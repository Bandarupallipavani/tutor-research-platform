import { ChangePasswordCard } from "@/components/account/change-password-card";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ModelConfigToggle } from "@/components/settings/model-config-toggle";
import { UserRoleSelect } from "@/components/settings/user-role-select";

const PROVIDER_ENV: { provider: string; envVar: string; configured: boolean }[] = [
  { provider: "OpenAI", envVar: "OPENAI_API_KEY", configured: Boolean(process.env.OPENAI_API_KEY) },
  { provider: "Google Gemini", envVar: "GOOGLE_GEMINI_API_KEY", configured: Boolean(process.env.GOOGLE_GEMINI_API_KEY) },
  { provider: "Groq (Llama)", envVar: "GROQ_API_KEY", configured: Boolean(process.env.GROQ_API_KEY) },
];

export default async function SettingsPage() {
  const session = await requireResearchAccess();
  const modelConfigs = await prisma.modelConfiguration.findMany({ orderBy: [{ provider: "asc" }, { modelName: "asc" }] });
  const canEditModels = session.role === "ADMIN";
  const users = canEditModels
    ? await prisma.user.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, name: true, email: true, role: true, createdAt: true } })
    : [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">Account, provider configuration, and model availability.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 text-sm">
          <p>
            <span className="text-muted-foreground">Name: </span>
            {session.name}
          </p>
          <p>
            <span className="text-muted-foreground">Email: </span>
            {session.email}
          </p>
          <p>
            <span className="text-muted-foreground">Role: </span>
            <Badge variant="secondary">{session.role}</Badge>
          </p>
        </CardContent>
      </Card>

      <ChangePasswordCard />

      <Card>
        <CardHeader>
          <CardTitle>LLM provider API keys</CardTitle>
          <CardDescription>
            Configured server-side via environment variables — never entered or displayed here. A provider without a
            configured key automatically falls back to the deterministic MOCK provider for any run that selects it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Provider</TableHead>
                <TableHead>Environment variable</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {PROVIDER_ENV.map((p) => (
                <TableRow key={p.provider}>
                  <TableCell className="font-medium">{p.provider}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{p.envVar}</TableCell>
                  <TableCell>
                    <Badge variant={p.configured ? "success" : "outline"}>{p.configured ? "Configured" : "Not configured"}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Model configurations</CardTitle>
          <CardDescription>
            {canEditModels
              ? "Toggle which models are selectable when creating new experiments."
              : "Only admins can activate or deactivate models."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Provider</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Display name</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {modelConfigs.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>{m.provider}</TableCell>
                  <TableCell className="font-mono text-xs">{m.modelName}</TableCell>
                  <TableCell>{m.displayName}</TableCell>
                  <TableCell>
                    <ModelConfigToggle id={m.id} isActive={m.isActive} canEdit={canEditModels} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {canEditModels && (
        <Card>
          <CardHeader>
            <CardTitle>Users &amp; roles</CardTitle>
            <CardDescription>
              Everyone who registers starts as a STUDENT and only sees the student app. Promote researchers and teacher reviewers here — changes apply
              on their next page load, no re-login needed.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">{u.name}</TableCell>
                    <TableCell className="text-muted-foreground">{u.email}</TableCell>
                    <TableCell className="text-muted-foreground">{u.createdAt.toLocaleDateString()}</TableCell>
                    <TableCell>
                      <UserRoleSelect userId={u.id} name={u.name} role={u.role} disabled={u.id === session.userId} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
