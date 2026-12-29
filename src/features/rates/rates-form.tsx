'use client';

import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react';

import { LANGUAGES } from '@/data/calls';
import {
  DEFAULT_VALUES,
  describeRate,
  describeTier,
  MAX_CARDS,
  REASON_LABEL,
  REASONS,
  scopeKey,
  SERVICE_LABEL,
  SERVICES,
  validateRates,
  valuesForScope,
} from '@/lib/rates';
import type { CardValues, RatesErrors, RatesFormValues, Reason, SavedRates, Service } from '@/lib/rates';
import { Badge, Notice } from '@/ui/bits';
import { Button } from '@/ui/button';
import { Chip, Chips, Segmented, Switch } from '@/ui/choice';
import { AffixInput, Field, FieldGroup, Input, Select } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { useUnsavedGuard } from '@/ui/use-unsaved-guard';

import { saveRates } from './actions';
import styles from './rates.module.css';

const MODES = [
  { value: 'default', label: 'Account default' },
  { value: 'language', label: 'One language' },
] as const;

const FEE_TYPES = [
  { value: 'percent', label: 'Percent' },
  { value: 'fixed', label: 'Fixed fee' },
] as const;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

type RatesFormProps = { saved: SavedRates };

/**
 * One form for every case. The mode decides which fields take part:
 * "Account default" has no language; "One language" adds the language and may
 * inherit the default cancellation rules, which switches the rule cards off.
 */
export function RatesForm({ saved: initialSaved }: RatesFormProps) {
  const [saved, setSaved] = useState(initialSaved);
  // What the summary shows: the saved policy, or the one being saved right now.
  const [shownSaved, showOptimistic] = useOptimistic(saved);
  const [saving, startSaving] = useTransition();

  const [values, setValues] = useState<RatesFormValues>(() => valuesForScope(saved, 'default', ''));
  const baseline = valuesForScope(saved, values.mode, values.language);
  const dirty = !same(values, baseline);

  // Errors appear after the first attempt to save, then follow every edit.
  const [attempted, setAttempted] = useState(false);
  const [serverErrors, setServerErrors] = useState<RatesErrors | null>(null);
  const [result, setResult] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const errors: RatesErrors = attempted ? (validateRates(values).errors ?? serverErrors ?? {}) : {};

  const formRef = useRef<HTMLFormElement>(null);
  const [focusRequest, setFocusRequest] = useState<{ selector: string } | null>(null);
  useEffect(() => {
    if (!focusRequest) return;
    formRef.current?.querySelector<HTMLElement>(focusRequest.selector)?.focus();
  }, [focusRequest]);

  const guard = useUnsavedGuard(dirty);
  const inherits = values.mode === 'language' && values.inheritCancellation;

  function edit(patch: Partial<RatesFormValues>) {
    setValues((current) => ({ ...current, ...patch }));
    setResult(null);
    setServerErrors(null);
  }
  function loadScope(mode: RatesFormValues['mode'], language: string) {
    setValues(valuesForScope(saved, mode, language));
    setAttempted(false);
    setResult(null);
  }
  /** Another scope replaces the draft, so unsaved edits are confirmed first; a save in flight finishes first. */
  function switchScope(mode: RatesFormValues['mode'], language: string) {
    if (saving) return;
    guard.ask(() => loadScope(mode, language));
  }
  const editRate = (service: Service, patch: Partial<RatesFormValues['rates'][Service]>) =>
    edit({ rates: { ...values.rates, [service]: { ...values.rates[service], ...patch } } });
  const editCard = (key: string, patch: Partial<CardValues>) =>
    edit({ cards: values.cards.map((card) => (card.key === key ? { ...card, ...patch } : card)) });

  function addCard() {
    const key = crypto.randomUUID();
    edit({ cards: [...values.cards, { key, reasons: [...REASONS], withinHours: '', feeType: 'percent', amount: '' }] });
    setFocusRequest({ selector: `[data-card="${key}"] input[inputmode="numeric"]` });
  }
  function removeCard(key: string) {
    edit({ cards: values.cards.filter((card) => card.key !== key) });
    setFocusRequest({ selector: '[data-add-rule]' });
  }
  function toggleReason(card: CardValues, reason: Reason | 'any', on: boolean) {
    const reasons = reason === 'any' ? (on ? [...REASONS] : []) : REASONS.filter((r) => (r === reason ? on : card.reasons.includes(r)));
    editCard(card.key, { reasons });
  }

  function submit() {
    setAttempted(true);
    const check = validateRates(values);
    if (check.errors) {
      setResult({ tone: 'bad', text: `Fix ${Object.keys(check.errors).length} ${Object.keys(check.errors).length === 1 ? 'field' : 'fields'} to save.` });
      // A group of chips has no aria-invalid of its own; FieldGroup marks it.
      setFocusRequest({ selector: '[aria-invalid="true"], [data-invalid] input' });
      return;
    }
    const submitted = values;
    startSaving(async () => {
      // Shown at once; React drops it if the transition ends without a real save.
      showOptimistic({ ...saved, [scopeKey(submitted)]: submitted });
      const response = await saveRates(submitted, simulateFailure);
      if (response.ok) {
        setSaved(response.saved);
        setAttempted(false);
        setResult({ tone: 'good', text: 'Rates saved.' });
      } else {
        setServerErrors(response.errors);
        setResult({ tone: 'bad', text: response.message });
      }
    });
  }

  return (
    <div className={styles.layout}>
      <div className={styles.columns}>
        <form
          ref={formRef}
          className={styles.form}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <section className={styles.panel} aria-labelledby="scope-title">
            <h2 id="scope-title" className={styles.panelTitle}>
              Applies to
            </h2>
            <div className={styles.scopeRow}>
              <FieldGroup legend="Scope" description="A language's rates override the account default.">
                <Segmented name="mode" options={MODES} value={values.mode} onChange={(mode) => switchScope(mode, mode === 'language' ? values.language : '')} />
              </FieldGroup>
              <Field label="Language" error={errors.language} description={values.mode === 'default' ? 'Used by "One language" only.' : undefined}>
                <Select
                  name="language"
                  value={values.language}
                  disabled={values.mode === 'default' || saving}
                  onChange={(event) => switchScope('language', event.target.value)}
                >
                  <option value="">Choose a language</option>
                  {LANGUAGES.map((language) => (
                    <option key={language}>{language}</option>
                  ))}
                </Select>
              </Field>
            </div>
          </section>

          <section className={styles.panel} aria-labelledby="rates-title">
            <h2 id="rates-title" className={styles.panelTitle}>
              Rates
            </h2>
            {SERVICES.map((service) => (
              <fieldset key={service} className={styles.service}>
                <legend className={styles.serviceName}>{SERVICE_LABEL[service]}</legend>
                <Field label="Rate" error={errors[`rates.${service}.amount`]}>
                  <AffixInput
                    mark="$"
                    inputMode="decimal"
                    maxLength={10}
                    value={values.rates[service].amount}
                    onChange={(event) => editRate(service, { amount: event.target.value })}
                  />
                </Field>
                <Field label="Billed per">
                  <Select
                    value={values.rates[service].unit}
                    onChange={(event) => editRate(service, { unit: event.target.value === 'hour' ? 'hour' : 'minute' })}
                  >
                    <option value="minute">Minute</option>
                    <option value="hour">Hour</option>
                  </Select>
                </Field>
                <Field label="Minimum, minutes" error={errors[`rates.${service}.minimum`]}>
                  <Input
                    inputMode="numeric"
                    maxLength={4}
                    value={values.rates[service].minimum}
                    onChange={(event) => editRate(service, { minimum: event.target.value })}
                  />
                </Field>
              </fieldset>
            ))}
          </section>

          <section className={styles.panel} aria-labelledby="cancel-title">
            <div>
              <h2 id="cancel-title" className={styles.panelTitle}>
                Cancellation rules
              </h2>
              <p className={styles.panelLede}>Each rule charges for a scheduled call cancelled close to its start.</p>
            </div>
            {values.mode === 'language' && (
              <Switch checked={values.inheritCancellation} onChange={(event) => edit({ inheritCancellation: event.target.checked })}>
                Use the account default rules
              </Switch>
            )}
            {inherits ? (
              <p className={styles.inherited}>This language follows the account default. Turn the switch off to give it its own rules.</p>
            ) : (
              <>
                {values.cards.map((card, index) => {
                  const any = card.reasons.length === REASONS.length;
                  const path = `cards.${index}`;
                  return (
                    <div key={card.key} className={styles.card} data-card={card.key} role="group" aria-label={`Rule ${index + 1}`}>
                      <div className={styles.cardHead}>
                        <p className={styles.cardTitle}>Rule {index + 1}</p>
                        <Button variant="ghost" size="small" aria-label={`Remove rule ${index + 1}`} onClick={() => removeCard(card.key)}>
                          <Icon name="trash" size={16} />
                          Remove
                        </Button>
                      </div>
                      <FieldGroup legend="Charge when the reason is" error={errors[`${path}.reasons`]}>
                        <Chips>
                          <Chip checked={any} onChange={(event) => toggleReason(card, 'any', event.target.checked)}>
                            Any reason
                          </Chip>
                          {REASONS.map((reason) => (
                            <Chip key={reason} checked={card.reasons.includes(reason)} onChange={(event) => toggleReason(card, reason, event.target.checked)}>
                              {REASON_LABEL[reason]}
                            </Chip>
                          ))}
                        </Chips>
                      </FieldGroup>
                      <div className={styles.cardRow}>
                        <Field label="Hours before start" description="Cancelled later than this is charged." error={errors[`${path}.withinHours`]}>
                          <Input inputMode="numeric" maxLength={4} value={card.withinHours} onChange={(event) => editCard(card.key, { withinHours: event.target.value })} />
                        </Field>
                        <FieldGroup legend="Fee">
                          <Segmented
                            name={`fee-${card.key}`}
                            options={FEE_TYPES}
                            value={card.feeType}
                            // A new fee type starts empty: "50" must never turn from percent into dollars.
                            onChange={(feeType) => editCard(card.key, { feeType, amount: '' })}
                          />
                        </FieldGroup>
                        <Field label={card.feeType === 'percent' ? 'Percent of booked time' : 'Amount'} error={errors[`${path}.amount`]}>
                          <AffixInput
                            mark={card.feeType === 'percent' ? '%' : '$'}
                            inputMode={card.feeType === 'percent' ? 'numeric' : 'decimal'}
                            data-amount
                            maxLength={10}
                            value={card.amount}
                            onChange={(event) => editCard(card.key, { amount: event.target.value })}
                          />
                        </Field>
                      </div>
                    </div>
                  );
                })}
                <div>
                  <Button data-add-rule onClick={addCard} disabled={values.cards.length >= MAX_CARDS}>
                    <Icon name="plus" size={18} />
                    Add a rule
                  </Button>
                </div>
              </>
            )}
          </section>

          <Notice tone={result?.tone}>{result?.text}</Notice>
          <div className={styles.actions}>
            <Switch checked={simulateFailure} onChange={(event) => setSimulateFailure(event.target.checked)}>
              Demo: make the next save fail
            </Switch>
            <div className={styles.buttons}>
              <Button disabled={!dirty || saving} onClick={() => loadScope(values.mode, values.language)}>
                Discard
              </Button>
              <Button type="submit" variant="primary" disabled={saving || (!dirty && saved[scopeKey(values)] !== undefined)}>
                {saving ? 'Saving…' : 'Save rates'}
              </Button>
            </div>
          </div>
        </form>

        <PolicySummary saved={shownSaved} mode={values.mode} language={values.language} saving={saving} />
      </div>
      {guard.dialog}
    </div>
  );
}

function PolicySummary({ saved, mode, language, saving }: { saved: SavedRates; mode: RatesFormValues['mode']; language: string; saving: boolean }) {
  const key = scopeKey({ mode, language });
  const stored = saved[key];
  const policy = validateRates(stored ?? valuesForScope(saved, mode, language)).policy;
  const inherited = policy?.cancellation ?? validateRates(saved.default ?? DEFAULT_VALUES).policy?.cancellation ?? [];

  return (
    <aside className={`${styles.panel} ${styles.summary}`} aria-labelledby="summary-title">
      <div className={styles.summaryHead}>
        <h2 id="summary-title" className={styles.panelTitle}>
          {key === 'default' ? 'Account default' : key}
        </h2>
        <Badge tone={saving ? 'warn' : stored ? 'good' : 'neutral'}>{saving ? 'Saving' : stored ? 'Saved' : 'Not saved yet'}</Badge>
      </div>
      <p className={styles.panelLede}>What clients are charged, as saved. It updates when you save.</p>
      {policy && (
        <dl className={styles.summaryList}>
          {SERVICES.map((service) => (
            <div key={service}>
              <dt>{SERVICE_LABEL[service]}</dt>
              <dd>{describeRate(policy.rates[service])}</dd>
            </div>
          ))}
          <div>
            <dt>Cancellation{policy.cancellation === null && ' (account default)'}</dt>
            <dd>
              {inherited.length === 0 ? (
                'No charge for cancelling.'
              ) : (
                <ul>
                  {inherited.map((tier) => (
                    <li key={tier.withinHours}>{describeTier(tier)}</li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        </dl>
      )}
    </aside>
  );
}
