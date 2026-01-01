"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { getSecurityAnswers, saveSecurityAnswers, SecurityAnswers } from "@/lib/storage";

interface SecurityQuestion {
  id: string;
  question: string;
  category: string;
  weight: number;
  recommendation: string;
}

const SECURITY_QUESTIONS: SecurityQuestion[] = [
  // Self Custody
  {
    id: "hardware_wallet",
    question: "I use a hardware wallet for my Bitcoin",
    category: "Self Custody",
    weight: 2,
    recommendation: "Hardware wallets (Coldcard, Trezor, Ledger, etc.) provide the best security for self-custody. Your keys never touch an internet-connected device.",
  },
  {
    id: "own_keys",
    question: "I control my own private keys (not on an exchange)",
    category: "Self Custody",
    weight: 2,
    recommendation: "Not your keys, not your coins. Consider moving funds off exchanges to a wallet you control.",
  },
  {
    id: "no_custodian",
    question: "The majority of my stack is in self-custody",
    category: "Self Custody",
    weight: 1,
    recommendation: "Only keep on exchanges what you're actively trading. Long-term holdings should be in self-custody.",
  },
  // Backup
  {
    id: "seed_backup",
    question: "I have my seed phrase backed up offline",
    category: "Backup",
    weight: 2,
    recommendation: "Write your seed phrase on paper or stamp it in metal. Store in a secure location.",
  },
  {
    id: "no_digital_seed",
    question: "My seed phrase has never been stored digitally",
    category: "Backup",
    weight: 2,
    recommendation: "Never type, photograph, or store your seed phrase on any digital device. This includes password managers.",
  },
  {
    id: "backup_location",
    question: "My backup is stored in a separate physical location",
    category: "Backup",
    weight: 1,
    recommendation: "Consider a safety deposit box or trusted family member's location for disaster recovery.",
  },
  {
    id: "backup_tested",
    question: "I have tested recovering my wallet from backup",
    category: "Backup",
    weight: 1,
    recommendation: "Practice recovery on a separate device to ensure your backup works before you need it.",
  },
  // Advanced Security
  {
    id: "passphrase",
    question: "I use a passphrase (25th word) on my wallet",
    category: "Advanced Security",
    weight: 1,
    recommendation: "A passphrase adds another layer of protection. Even if someone finds your seed, they can't access funds without it.",
  },
  {
    id: "multisig",
    question: "I use or have considered multisig for large amounts",
    category: "Advanced Security",
    weight: 1,
    recommendation: "Multi-signature setups require multiple keys to spend, eliminating single points of failure.",
  },
  {
    id: "dedicated_device",
    question: "I use a dedicated device for Bitcoin transactions",
    category: "Advanced Security",
    weight: 1,
    recommendation: "A device used only for Bitcoin reduces attack surface from malware and phishing.",
  },
  // Operational Security
  {
    id: "privacy_conscious",
    question: "I don't publicly share my Bitcoin holdings",
    category: "Operational Security",
    weight: 1,
    recommendation: "Publicly known holders become targets. Practice privacy about your stack.",
  },
  {
    id: "verify_addresses",
    question: "I verify receive addresses on my hardware wallet display",
    category: "Operational Security",
    weight: 1,
    recommendation: "Always verify addresses on your hardware wallet. Malware can swap addresses on screen.",
  },
  {
    id: "small_test",
    question: "I send small test transactions before large ones",
    category: "Operational Security",
    weight: 1,
    recommendation: "A small test transaction confirms the address is correct before sending significant amounts.",
  },
  // Inheritance
  {
    id: "inheritance_plan",
    question: "I have an inheritance plan for my Bitcoin",
    category: "Inheritance",
    weight: 1,
    recommendation: "Ensure trusted family members can access your Bitcoin if something happens to you.",
  },
];

const CATEGORIES = ["Self Custody", "Backup", "Advanced Security", "Operational Security", "Inheritance"];

export default function SecurityPage() {
  const [answers, setAnswers] = useState<SecurityAnswers>({});

  useEffect(() => {
    setAnswers(getSecurityAnswers());
  }, []);

  const handleChange = (id: string, checked: boolean) => {
    const newAnswers = { ...answers, [id]: checked };
    setAnswers(newAnswers);
    saveSecurityAnswers(newAnswers);
  };

  // Calculate score
  const maxScore = SECURITY_QUESTIONS.reduce((sum, q) => sum + q.weight, 0);
  const currentScore = SECURITY_QUESTIONS.reduce(
    (sum, q) => sum + (answers[q.id] ? q.weight : 0),
    0
  );
  const scorePercent = maxScore > 0 ? (currentScore / maxScore) * 100 : 0;

  // Get recommendations (questions not checked)
  const recommendations = SECURITY_QUESTIONS.filter((q) => !answers[q.id]);

  // Get score label
  const getScoreLabel = () => {
    if (scorePercent >= 90) return { label: "Excellent", color: "bg-green-500" };
    if (scorePercent >= 70) return { label: "Good", color: "bg-primary" };
    if (scorePercent >= 50) return { label: "Fair", color: "bg-yellow-500" };
    return { label: "Needs Work", color: "bg-destructive" };
  };

  const scoreInfo = getScoreLabel();

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Security Scorecard</h1>
        <p className="text-muted-foreground">
          Evaluate your Bitcoin security practices and get personalized recommendations.
        </p>
      </div>

      {/* Score Card */}
      <Card className="border-2">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl">Your Security Score</CardTitle>
              <CardDescription>Based on {SECURITY_QUESTIONS.length} security best practices</CardDescription>
            </div>
            <div className="text-right">
              <p className="text-4xl font-bold">{Math.round(scorePercent)}%</p>
              <Badge className={scoreInfo.color}>{scoreInfo.label}</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Progress value={scorePercent} className="h-3" />
          <p className="mt-2 text-sm text-muted-foreground">
            {currentScore} of {maxScore} points
          </p>
        </CardContent>
      </Card>

      {/* Checklist by Category */}
      <div className="space-y-6">
        {CATEGORIES.map((category) => {
          const categoryQuestions = SECURITY_QUESTIONS.filter((q) => q.category === category);
          const categoryScore = categoryQuestions.filter((q) => answers[q.id]).length;

          return (
            <Card key={category}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{category}</CardTitle>
                  <Badge variant="outline">
                    {categoryScore}/{categoryQuestions.length}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {categoryQuestions.map((question) => (
                  <div key={question.id} className="flex items-start space-x-3">
                    <Checkbox
                      id={question.id}
                      checked={answers[question.id] || false}
                      onCheckedChange={(checked) => handleChange(question.id, checked as boolean)}
                    />
                    <div className="space-y-1">
                      <Label
                        htmlFor={question.id}
                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                      >
                        {question.question}
                        {question.weight > 1 && (
                          <Badge variant="secondary" className="ml-2 text-xs">
                            Important
                          </Badge>
                        )}
                      </Label>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Recommendations */}
      {recommendations.length > 0 && (
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-lg">Recommendations</CardTitle>
            <CardDescription>
              Areas to improve your Bitcoin security
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {recommendations.slice(0, 5).map((rec, index) => (
              <div key={rec.id}>
                {index > 0 && <Separator className="my-4" />}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{rec.category}</Badge>
                    {rec.weight > 1 && (
                      <Badge variant="destructive" className="text-xs">
                        High Priority
                      </Badge>
                    )}
                  </div>
                  <p className="font-medium">{rec.question}</p>
                  <p className="text-sm text-muted-foreground">{rec.recommendation}</p>
                </div>
              </div>
            ))}
            {recommendations.length > 5 && (
              <p className="text-sm text-muted-foreground pt-2">
                + {recommendations.length - 5} more recommendations. Check the items above to reveal more.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* All Checked */}
      {recommendations.length === 0 && (
        <Card className="border-green-500/20 bg-green-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <span>🎉</span> Perfect Score!
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            <p>
              You&apos;re following all recommended Bitcoin security practices. Stay vigilant and
              continue to learn about new threats and best practices.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Resources */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Learn More</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            <strong>Books:</strong> &quot;Mastering Bitcoin&quot; by Andreas Antonopoulos, &quot;The Bitcoin Standard&quot; by Saifedean Ammous
          </p>
          <p>
            <strong>Resources:</strong> bitcoin.org, keys.casa/security, btcguide.github.io
          </p>
          <p>
            <strong>Remember:</strong> Security is an ongoing practice, not a one-time setup. Review your practices regularly.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
