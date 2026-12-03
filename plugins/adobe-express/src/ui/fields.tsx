// The panel's form for each kind of content. Field names match
// core/content.ts, which builds the code's content from them.

import { useId } from "react";
import {
  type ContentField,
  type ContentFields,
  type ContentType,
  WIFI_SECURITY,
} from "../core/content";

type TextFieldName = Exclude<keyof ContentFields, "hidden">;

interface FieldSpec {
  name: TextFieldName;
  label: string;
  placeholder?: string;
  kind?: "text" | "url" | "email" | "tel" | "password" | "textarea";
  autoComplete?: string;
  optional?: boolean;
}

const CONTACT_MAIN: readonly FieldSpec[] = [
  { name: "firstName", label: "First name", autoComplete: "off" },
  { name: "lastName", label: "Last name", autoComplete: "off" },
  { name: "organization", label: "Organization", optional: true },
  { name: "title", label: "Job title", optional: true },
  {
    name: "phone",
    label: "Mobile phone",
    kind: "tel",
    placeholder: "+1 555 010 0199",
    optional: true,
  },
  { name: "email", label: "Email", kind: "email", optional: true },
  {
    name: "website",
    label: "Website",
    kind: "url",
    placeholder: "example.com",
    optional: true,
  },
];

const CONTACT_MORE: readonly FieldSpec[] = [
  { name: "workPhone", label: "Work phone", kind: "tel", optional: true },
  { name: "street", label: "Street", optional: true },
  { name: "city", label: "City", optional: true },
  { name: "region", label: "State or region", optional: true },
  { name: "postalCode", label: "Postal code", optional: true },
  { name: "country", label: "Country", optional: true },
  { name: "note", label: "Note", kind: "textarea", optional: true },
];

const FIELDS: Record<
  Exclude<ContentType, "wifi" | "contact">,
  readonly FieldSpec[]
> = {
  url: [
    {
      name: "url",
      label: "Link",
      kind: "url",
      placeholder: "https://example.com",
    },
  ],
  text: [{ name: "text", label: "Text", kind: "textarea" }],
  email: [
    {
      name: "to",
      label: "To",
      kind: "email",
      placeholder: "name@example.com",
    },
    { name: "subject", label: "Subject", optional: true },
    { name: "body", label: "Message", kind: "textarea", optional: true },
  ],
  phone: [
    {
      name: "phone",
      label: "Phone number",
      kind: "tel",
      placeholder: "+1 555 010 0199",
    },
  ],
  sms: [
    {
      name: "phone",
      label: "Phone number",
      kind: "tel",
      placeholder: "+1 555 010 0199",
    },
    { name: "message", label: "Message", kind: "textarea", optional: true },
  ],
};

export interface FieldsProps {
  type: ContentType;
  fields: ContentFields;
  /** The field with a problem and what it is, shown once the person has typed */
  problem: { field: ContentField; message: string } | null;
  onChange: (patch: Partial<ContentFields>) => void;
}

function TextField({
  spec,
  value,
  error,
  onChange,
}: {
  spec: FieldSpec;
  value: string;
  error: string | null;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const hintId = useId();
  const common = {
    "aria-describedby": error ? hintId : undefined,
    "aria-invalid": error ? true : undefined,
    autoComplete: spec.autoComplete ?? "off",
    id,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => onChange(event.target.value),
    placeholder: spec.placeholder,
    spellCheck: false,
    value,
  };
  return (
    <div className="field">
      <label htmlFor={id}>
        {spec.label}
        {spec.optional && <span className="optional"> (optional)</span>}
      </label>
      {spec.kind === "textarea" ? (
        <textarea {...common} rows={3} />
      ) : (
        <input {...common} type={spec.kind ?? "text"} />
      )}
      {error && (
        <p className="hint" data-tone="error" id={hintId}>
          {error}
        </p>
      )}
    </div>
  );
}

function SpecList({
  specs,
  fields,
  problem,
  onChange,
}: {
  specs: readonly FieldSpec[];
} & Omit<FieldsProps, "type">) {
  return (
    <>
      {specs.map((spec) => (
        <TextField
          error={problem?.field === spec.name ? problem.message : null}
          key={spec.name}
          onChange={(value) => onChange({ [spec.name]: value })}
          spec={spec}
          value={fields[spec.name] ?? ""}
        />
      ))}
    </>
  );
}

function WifiFields({ fields, problem, onChange }: Omit<FieldsProps, "type">) {
  const securityId = useId();
  const security = fields.security ?? "WPA";
  return (
    <>
      <SpecList
        fields={fields}
        onChange={onChange}
        problem={problem}
        specs={[{ name: "ssid", label: "Network name (SSID)" }]}
      />
      <div className="field">
        <label htmlFor={securityId}>Security</label>
        <select
          id={securityId}
          onChange={(event) => onChange({ security: event.target.value })}
          value={security}
        >
          {WIFI_SECURITY.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      {security !== "nopass" && (
        <SpecList
          fields={fields}
          onChange={onChange}
          problem={problem}
          specs={[{ name: "password", label: "Password", kind: "password" }]}
        />
      )}
      <label className="check">
        <input
          checked={fields.hidden === true}
          onChange={(event) => onChange({ hidden: event.target.checked })}
          type="checkbox"
        />
        Hidden network
      </label>
    </>
  );
}

function ContactFields({
  fields,
  problem,
  onChange,
}: Omit<FieldsProps, "type">) {
  const moreHasProblem = CONTACT_MORE.some(
    (spec) => spec.name === problem?.field
  );
  return (
    <>
      <p className="hint">Enter a name or an organization.</p>
      <SpecList
        fields={fields}
        onChange={onChange}
        problem={problem}
        specs={CONTACT_MAIN}
      />
      <details className="more" open={moreHasProblem || undefined}>
        <summary>Address, work phone and note</summary>
        <div className="more-fields">
          <SpecList
            fields={fields}
            onChange={onChange}
            problem={problem}
            specs={CONTACT_MORE}
          />
        </div>
      </details>
    </>
  );
}

export function ContentFieldsForm({
  type,
  fields,
  problem,
  onChange,
}: FieldsProps) {
  if (type === "wifi") {
    return <WifiFields fields={fields} onChange={onChange} problem={problem} />;
  }
  if (type === "contact") {
    return (
      <ContactFields fields={fields} onChange={onChange} problem={problem} />
    );
  }
  return (
    <SpecList
      fields={fields}
      onChange={onChange}
      problem={problem}
      specs={FIELDS[type]}
    />
  );
}
