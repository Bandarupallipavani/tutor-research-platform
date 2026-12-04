import { getAnalytics } from "@/server/services/analytics/compare";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { TutorRadarChart } from "@/components/charts/tutor-radar-chart";
import { DistributionChart } from "@/components/charts/distribution-chart";
import type { GroupStats } from "@/server/services/analytics/compare";

function GroupStatsTable({ groups }: { groups: GroupStats[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Group</TableHead>
          <TableHead>N</TableHead>
          <TableHead>Pre-test (M ± SD)</TableHead>
          <TableHead>Post-test (M ± SD)</TableHead>
          <TableHead>Improvement (pp)</TableHead>
          <TableHead>Teaching quality</TableHead>
          <TableHead>Answer leakage rate</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((g) => (
          <TableRow key={g.key}>
            <TableCell className="font-medium">{g.label}</TableCell>
            <TableCell>{g.n}</TableCell>
            <TableCell>{g.preTestScore ? `${g.preTestScore.mean} ± ${g.preTestScore.stdDev}` : "—"}</TableCell>
            <TableCell>{g.postTestScore ? `${g.postTestScore.mean} ± ${g.postTestScore.stdDev}` : "—"}</TableCell>
            <TableCell>{g.percentPointImprovement ? g.percentPointImprovement.mean : "—"}</TableCell>
            <TableCell>{g.teachingQualityScore ? g.teachingQualityScore.mean : "—"}</TableCell>
            <TableCell>{g.answerLeakageRate ? g.answerLeakageRate.mean : "—"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default async function AnalyticsPage() {
  const analytics = await getAnalytics();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Analytics</h1>
        <p className="text-sm text-muted-foreground">
          Exploratory comparisons across tutor strategy, simulated-student profile, and model provider. Statistical tests require at least{" "}
          {analytics.minSampleSizeForInference} runs per group and should not be read as confirmatory with small samples.
        </p>
      </div>

      {!analytics.hasData ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">No completed experiment runs yet — analytics will populate once experiments finish.</CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Headline question: Hybrid vs. Direct-Answer</CardTitle>
              <CardDescription>
                Does the Hybrid tutor help students as much as the Direct-Answer tutor without giving answers away? Learning gain should be similar; answer
                leakage should be lower. Exploratory — see the sample-size note above.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!analytics.hybridVsDirect ? (
                <p className="py-4 text-sm text-muted-foreground">Needs completed runs from both the Hybrid and the Direct-Answer tutor.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Metric</TableHead>
                      <TableHead>Hybrid (M ± SD, n)</TableHead>
                      <TableHead>Direct-Answer (M ± SD, n)</TableHead>
                      <TableHead>Cohen&apos;s d</TableHead>
                      <TableHead>Approx. p</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(
                      [
                        ["Learning improvement (percentage points)", analytics.hybridVsDirect.improvement],
                        ["Answer leakage rate (0 = none, 1 = max)", analytics.hybridVsDirect.answerLeakage],
                      ] as const
                    ).map(([label, m]) => (
                      <TableRow key={label}>
                        <TableCell className="font-medium">{label}</TableCell>
                        <TableCell>{m.hybrid ? `${m.hybrid.mean} ± ${m.hybrid.stdDev} (n=${m.hybrid.n})` : "—"}</TableCell>
                        <TableCell>{m.direct ? `${m.direct.mean} ± ${m.direct.stdDev} (n=${m.direct.n})` : "—"}</TableCell>
                        <TableCell>{m.cohensD ?? "—"}</TableCell>
                        <TableCell>{m.welch?.approxPValue ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Socratic vs. Direct-Answer vs. Hybrid — multi-metric profile</CardTitle>
            </CardHeader>
            <CardContent>
              <TutorRadarChart groups={analytics.byTutor} />
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Post-test score distribution by tutor</CardTitle>
                <CardDescription>Bars show mean ± 1 SD.</CardDescription>
              </CardHeader>
              <CardContent>
                <DistributionChart groups={analytics.byTutor} metric="postTestScore" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Teaching quality distribution by tutor</CardTitle>
                <CardDescription>Bars show mean ± 1 SD.</CardDescription>
              </CardHeader>
              <CardContent>
                <DistributionChart groups={analytics.byTutor} metric="teachingQualityScore" />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Tutor strategy comparison</CardTitle>
            </CardHeader>
            <CardContent>
              <GroupStatsTable groups={analytics.byTutor} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pairwise significance (post-test score)</CardTitle>
              <CardDescription>Welch&apos;s t-test (normal-approximated p-value) + Cohen&apos;s d. Exploratory — see sample-size note above.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Comparison</TableHead>
                    <TableHead>Cohen&apos;s d</TableHead>
                    <TableHead>t</TableHead>
                    <TableHead>df</TableHead>
                    <TableHead>Approx. p</TableHead>
                    <TableHead>Reliable?</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {analytics.tutorPairwiseComparisons.map((c) => (
                    <TableRow key={`${c.groupA}-${c.groupB}`}>
                      <TableCell className="font-medium">
                        {c.groupA} vs {c.groupB}
                      </TableCell>
                      <TableCell>{c.cohensD ?? "—"}</TableCell>
                      <TableCell>{c.welch?.t ?? "—"}</TableCell>
                      <TableCell>{c.welch?.df ?? "—"}</TableCell>
                      <TableCell>{c.welch?.approxPValue ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant={c.meaningful ? "success" : "outline"}>{c.meaningful ? "n ≥ min" : "sample too small"}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>By simulated student profile</CardTitle>
              </CardHeader>
              <CardContent>
                <GroupStatsTable groups={analytics.byStudentAgent} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>By model provider</CardTitle>
              </CardHeader>
              <CardContent>
                <GroupStatsTable groups={analytics.byModelProvider} />
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
