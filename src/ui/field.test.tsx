import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Field, FieldGroup, Input } from './field';

describe('Field', () => {
  it('names the control with its label', () => {
    render(
      <Field label="Email">
        <Input name="email" />
      </Field>,
    );
    expect(screen.getByLabelText('Email')).toHaveAttribute('name', 'email');
  });

  it('describes the control with the description and, when present, the error', () => {
    const { rerender } = render(
      <Field label="Hours" description="Whole hours only.">
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText('Hours');
    expect(input).toHaveAccessibleDescription('Whole hours only.');
    expect(input).not.toHaveAttribute('aria-invalid');

    rerender(
      <Field label="Hours" description="Whole hours only." error="Enter whole hours from 1 to 720.">
        <Input />
      </Field>,
    );
    expect(input).toHaveAccessibleDescription('Whole hours only. Enter whole hours from 1 to 720.');
    expect(input).toBeInvalid();
  });

  it('marks optional fields in the label text', () => {
    render(
      <Field label="Note" optional>
        <Input />
      </Field>,
    );
    expect(screen.getByLabelText('Note (optional)')).toBeInTheDocument();
  });

  it('gives two fields different ids', () => {
    render(
      <>
        <Field label="From">
          <Input />
        </Field>
        <Field label="To">
          <Input />
        </Field>
      </>,
    );
    expect(screen.getByLabelText('From').id).not.toBe(screen.getByLabelText('To').id);
  });
});

describe('FieldGroup', () => {
  it('is a named group that carries its error', () => {
    render(
      <FieldGroup legend="Reasons" error="Pick at least one reason.">
        <input type="checkbox" aria-label="No-show" />
      </FieldGroup>,
    );
    expect(screen.getByRole('group', { name: 'Reasons' })).toHaveAccessibleDescription('Pick at least one reason.');
  });
});
