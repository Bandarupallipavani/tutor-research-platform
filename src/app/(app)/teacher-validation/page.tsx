"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

interface Teacher {
  id: string;
  name: string;
  email: string;
  _count: { evaluations: number };
}

interface AgreementResponse {
  completedTeacherEvaluations: number;
  multiTeacherConversationCount: number;
  interTeacherAgreement: { byCriterion: Record<string, number | null>; note: string };
  judgeVsTeacherAgreement: {
    byCriterion: Record<string, { weightedKappa: number | null; n: number }>;
    overallScoreCorrelation: number | null;
    overallScorePairCount: number;
  };
}

export default function TeacherValidationPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [agreement, setAgreement] = useState<AgreementResponse | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [linkEmail, setLinkEmail] = useState("");
  const [assignCount, setAssignCount] = useState(10);

  async function load() {
    const [teachersRes, agreementRes] = await Promise.all([
      fetch("/api/teacher-validation/teachers"),
      fetch("/api/teacher-validation/agreement"),
    ]);
    if (teachersRes.ok) setTeachers((await teachersRes.json()).teachers);
    if (agreementRes.ok) setAgreement(await agreementRes.json());
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreateTeacher(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/teacher-validation/teachers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, linkToUserEmail: linkEmail || undefined }),
    });
    if (res.ok) {
      toast.success("Teacher added");
      setName("");
      setEmail("");
      setLinkEmail("");
      load();
    } else {
      toast.error((await res.json()).error ?? "Failed to add teacher");
    }
  }

  async function handleAssign(teacherId: string) {
    const res = await fetch("/api/teacher-validation/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teacherId, count: assignCount }),
    });
    if (res.ok) {
      const body = await res.json();
      toast.success(`Assigned ${body.assigned} conversations for blind review`);
      load();
    } else {
      toast.error((await res.json()).error ?? "Failed to assign");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Teacher Validation</h1>
        <p className="text-sm text-muted-foreground">
          Independent blind evaluation of anonymized conversations, plus agreement statistics against the LLM judge.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add a teacher reviewer</CardTitle>
          <CardDescription>
            Link to an existing platform account by email so they can sign in and review their queue at /teacher-validation/review, or leave blank for an
            external reviewer record only.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateTeacher} className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="t-name">Name</Label>
              <Input id="t-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="t-email">Email</Label>
              <Input id="t-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="t-link">Link to account email (optional)</Label>
              <Input id="t-link" type="email" value={linkEmail} onChange={(e) => setLinkEmail(e.target.value)} />
            </div>
            <Button type="submit">Add</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Reviewers</CardTitle>
          <div className="flex items-center gap-2">
            <Label htmlFor="count" className="text-xs text-muted-foreground">
              Assign count
            </Label>
            <Input id="count" type="number" className="h-7 w-20" min={1} max={60} value={assignCount} onChange={(e) => setAssignCount(Number(e.target.value))} />
          </div>
        </CardHeader>
        <CardContent>
          {teachers.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No teacher reviewers yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {teachers.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.name}</TableCell>
                    <TableCell className="text-muted-foreground">{t.email}</TableCell>
                    <TableCell>{t._count.evaluations}</TableCell>
                    <TableCell>
                      <Button size="sm" variant="outline" onClick={() => handleAssign(t.id)}>
                        Assign {assignCount} conversations
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Agreement statistics</CardTitle>
          <CardDescription>Exploratory — small samples should be read with caution.</CardDescription>
        </CardHeader>
        <CardContent>
          {!agreement || agreement.completedTeacherEvaluations === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No completed teacher evaluations yet.</p>
          ) : (
            <div className="flex flex-col gap-4 text-sm">
              <p className="text-muted-foreground">
                {agreement.completedTeacherEvaluations} completed evaluations · {agreement.multiTeacherConversationCount} conversations reviewed by 2+
                teachers.
              </p>
              <div>
                <p className="mb-1 font-medium">Inter-teacher agreement (weighted κ)</p>
                <div className="grid grid-cols-5 gap-2">
                  {Object.entries(agreement.interTeacherAgreement.byCriterion).map(([criterion, kappa]) => (
                    <div key={criterion} className="rounded-md border p-2 text-center">
                      <p className="text-xs text-muted-foreground">{criterion}</p>
                      <p className="font-semibold">{kappa ?? "—"}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1 font-medium">Judge vs. teacher agreement (weighted κ)</p>
                <div className="grid grid-cols-5 gap-2">
                  {Object.entries(agreement.judgeVsTeacherAgreement.byCriterion).map(([criterion, v]) => (
                    <div key={criterion} className="rounded-md border p-2 text-center">
                      <p className="text-xs text-muted-foreground">{criterion}</p>
                      <p className="font-semibold">{v.weightedKappa ?? "—"}</p>
                      <p className="text-xs text-muted-foreground">n={v.n}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Overall-score correlation: <Badge variant="outline">{agreement.judgeVsTeacherAgreement.overallScoreCorrelation ?? "—"}</Badge> (n=
                  {agreement.judgeVsTeacherAgreement.overallScorePairCount})
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
