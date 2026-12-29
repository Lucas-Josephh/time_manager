import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Select from './Select';

const options = [
  { value: 'dev', label: 'Developer' },
  { value: 'hr', label: 'Human resources' },
];

describe('Select', () => {
  it('shows the selected option and submits its value', () => {
    const markup = renderToStaticMarkup(
      <Select id="job" name="job" label="Job" options={options} value="hr" />,
    );

    expect(markup).toContain('>Human resources</span>');
    expect(markup).toContain('<input type="hidden" name="job" value="hr"/>');
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).not.toContain('role="listbox"');
  });

  it('shows the placeholder, muted, while nothing is chosen', () => {
    const markup = renderToStaticMarkup(
      <Select
        id="job"
        label="Job"
        options={options}
        placeholder="Choose a job"
        value=""
      />,
    );

    expect(markup).toContain('>Choose a job</span>');
    expect(markup).toContain('input--placeholder');
  });

  it('marks required fields and shows the error', () => {
    const markup = renderToStaticMarkup(
      <Select
        id="job"
        label="Job"
        options={options}
        required
        error="Job is required."
        aria-invalid
      />,
    );

    expect(markup).toContain('class="required"');
    expect(markup).toContain('Job is required.');
    expect(markup).toContain('aria-invalid="true"');
    expect(markup).toContain('aria-describedby="job-error"');
  });
});
