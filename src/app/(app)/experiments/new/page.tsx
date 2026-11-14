"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface Project {
  id: string;
  name: string;
}
interface TutorAgent {
  id: string;
  key: string;
  name: string;
}
interface StudentProfile {
  id: string;
  name: string;
  studentAgent: { name: string };
}
interface ModelConfiguration {
  id: string;
  displayName: string;
  provider: string;
}

const TUTOR_KEYS = ["socratic", "direct", "hybrid"];

export default function NewExperimentPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [tutorAgents, setTutorAgents] = useState<TutorAgent[]>([]);
  const [studentProfiles, setStudentProfiles] = useState<StudentProfile[]>([]);
  const [modelConfigs, setModelConfigs] = useState<ModelConfiguration[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState("");
  const [newProjectName, setNewProjectName] = useState("");
  const [selectedTutors, setSelectedTutors] = useState<string[]>(TUTOR_KEYS);
  const [selectedProfiles, setSelectedProfiles] = useState<string[]>([]);
  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  const [judgeModelId, setJudgeModelId] = useState("");
  const [maxTurnPairs, setMaxTurnPairs] = useState(6);
  const [temperature, setTemperature] = useState(0.7);

  useEffect(() => {
    async function load() {
      const [projectsRes, tutorsRes, profilesRes, modelsRes] = await Promise.all([
        fetch("/api/research-projects"),
        fetch("/api/tutor-agents"),
        fetch("/api/student-profiles"),
        fetch("/api/model-configurations"),
      ]);
      const [projectsJson, tutorsJson, profilesJson, modelsJson] = await Promise.all([
        projectsRes.json(),
        tutorsRes.json(),
        profilesRes.json(),
        modelsRes.json(),
      ]);
      setProjects(projectsJson.projects ?? []);
      setTutorAgents(tutorsJson.tutorAgents ?? []);
      setStudentProfiles(profilesJson.studentProfiles ?? []);
      setModelConfigs(modelsJson.modelConfigurations ?? []);
      if (projectsJson.projects?.[0]) setProjectId(projectsJson.projects[0].id);
      if (profilesJson.studentProfiles?.length) setSelectedProfiles(profilesJson.studentProfiles.map((p: StudentProfile) => p.id));
      const mockConfig = modelsJson.modelConfigurations?.find((m: ModelConfiguration) => m.provider === "MOCK");
      if (mockConfig) {
        setSelectedModels([mockConfig.id]);
        setJudgeModelId(mockConfig.id);
      }
      setLoading(false);
    }
    load();
  }, []);

  function toggle(list: string[], setList: (v: string[]) => void, id: string) {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      let finalProjectId = projectId;
      if (!finalProjectId && newProjectName.trim()) {
        const res = await fetch("/api/research-projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: newProjectName.trim() }),
        });
        if (!res.ok) throw new Error((await res.json()).error ?? "Failed to create project");
        finalProjectId = (await res.json()).project.id;
      }
      if (!finalProjectId) {
        toast.error("Select or create a research project first");
        setSubmitting(false);
        return;
      }
      if (selectedTutors.length === 0 || selectedProfiles.length === 0 || selectedModels.length === 0 || !judgeModelId) {
        toast.error("Select at least one tutor, student profile, model, and a judge model");
        setSubmitting(false);
        return;
      }

      const res = await fetch("/api/experiments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: finalProjectId,
          name,
          description: description || undefined,
          config: {
            tutorAgentKeys: selectedTutors,
            studentProfileIds: selectedProfiles,
            modelConfigIds: selectedModels,
            judgeModelConfigId: judgeModelId,
            maxTurnPairs,
            concurrencyLimit: 3,
            temperature,
          },
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to create experiment");
      const { experiment } = await res.json();
      toast.success("Experiment created");
      router.push(`/experiments/${experiment.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">New experiment</h1>
        <p className="text-sm text-muted-foreground">Define a controlled comparison across tutor strategies, student profiles, and models.</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Basics</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">Experiment name</Label>
              <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="project">Research project</Label>
              <select
                id="project"
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
              >
                <option value="">— create new —</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              {!projectId && (
                <Input placeholder="New project name" value={newProjectName} onChange={(e) => setNewProjectName(e.target.value)} />
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tutor strategies</CardTitle>
            <CardDescription>Each selected tutor runs against every selected student profile and model.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {tutorAgents.map((t) => (
              <Checkbox key={t.id} label={t.name} checked={selectedTutors.includes(t.key)} onChange={() => toggle(selectedTutors, setSelectedTutors, t.key)} />
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Simulated student profiles</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {studentProfiles.map((p) => (
              <Checkbox key={p.id} label={`${p.studentAgent.name}`} checked={selectedProfiles.includes(p.id)} onChange={() => toggle(selectedProfiles, setSelectedProfiles, p.id)} />
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Models</CardTitle>
            <CardDescription>The MOCK model requires no API key and is safe for a dry run; real providers need keys configured in Settings.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {modelConfigs.map((m) => (
                <Checkbox key={m.id} label={m.displayName} checked={selectedModels.includes(m.id)} onChange={() => toggle(selectedModels, setSelectedModels, m.id)} />
              ))}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="judge">Judge model</Label>
              <select
                id="judge"
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={judgeModelId}
                onChange={(e) => setJudgeModelId(e.target.value)}
              >
                <option value="">— select —</option>
                {modelConfigs.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Run parameters</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="maxTurns">Max conversation turn-pairs</Label>
              <Input id="maxTurns" type="number" min={1} max={20} value={maxTurnPairs} onChange={(e) => setMaxTurnPairs(Number(e.target.value))} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="temperature">Temperature</Label>
              <Input id="temperature" type="number" min={0} max={2} step={0.1} value={temperature} onChange={(e) => setTemperature(Number(e.target.value))} />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" disabled={submitting} size="lg">
          {submitting ? "Creating…" : "Create experiment"}
        </Button>
      </form>
    </div>
  );
}

function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent">
      <input type="checkbox" checked={checked} onChange={onChange} className="size-4" />
      {label}
    </label>
  );
}
