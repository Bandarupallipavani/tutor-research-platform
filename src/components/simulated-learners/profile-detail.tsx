function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Renders known knowledge/misconception profile shapes readably; falls back to raw JSON for anything unrecognized. */
export function ProfileDetail({ title, profile }: { title: string; profile: unknown }) {
  if (profile == null) return null;
  if (!isRecord(profile)) {
    return (
      <div>
        <p className="text-xs font-medium text-muted-foreground">{title}</p>
        <pre className="mt-1 overflow-x-auto rounded-md bg-muted p-3 text-xs">{JSON.stringify(profile, null, 2)}</pre>
      </div>
    );
  }

  const entries = Object.entries(profile);
  const recognized = entries.every(
    ([, v]) => typeof v === "string" || typeof v === "boolean" || (Array.isArray(v) && v.every((x) => typeof x === "string"))
  );

  if (!recognized) {
    return (
      <div>
        <p className="text-xs font-medium text-muted-foreground">{title}</p>
        <pre className="mt-1 overflow-x-auto rounded-md bg-muted p-3 text-xs">{JSON.stringify(profile, null, 2)}</pre>
      </div>
    );
  }

  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <dl className="mt-1 flex flex-col gap-1.5 text-sm">
        {entries.map(([key, value]) => (
          <div key={key}>
            <dt className="inline font-medium capitalize">{key.replace(/([A-Z])/g, " $1").trim()}: </dt>
            <dd className="inline text-muted-foreground">
              {Array.isArray(value) ? (
                <ul className="mt-1 list-disc pl-5">
                  {value.map((v, i) => (
                    <li key={i}>{v}</li>
                  ))}
                </ul>
              ) : typeof value === "boolean" ? (
                value ? "Yes" : "No"
              ) : (
                String(value)
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
