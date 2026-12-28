"use client"

import * as React from "react"
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "cn"

interface QuizQuestion {
  id: string
  prompt: string
  options: string[]
  correctIndex: number
  explanation: string
}

const QUESTIONS: QuizQuestion[] = [
  {
    id: "q1",
    prompt: "Which type of machine learning trains on labeled input-output pairs?",
    options: [
      "Unsupervised learning",
      "Supervised learning",
      "Clustering",
      "Dimensionality reduction",
    ],
    correctIndex: 1,
    explanation:
      "Supervised learning uses labeled examples (like house size → price) so the model can measure prediction error directly.",
  },
  {
    id: "q2",
    prompt: "What does Mean Squared Error (MSE) measure in linear regression?",
    options: [
      "The number of clusters K",
      "The average squared difference between predicted and actual values",
      "The learning rate of gradient descent",
      "The probability of a binary class",
    ],
    correctIndex: 1,
    explanation:
      "MSE averages (ŷ − y)² across all training examples; smaller MSE means a tighter fit to the data.",
  },
  {
    id: "q3",
    prompt: "In K-Means clustering, what are the two repeating steps?",
    options: [
      "Assign points to nearest centroid → move centroids to cluster mean",
      "Compute sigmoid → update learning rate",
      "Drop labels → calculate MSE",
      "Split tree → prune leaves",
    ],
    correctIndex: 0,
    explanation:
      "K-Means alternates between assigning each point to its closest centroid and recomputing each centroid as the mean of its assigned points.",
  },
  {
    id: "q4",
    prompt: "Why does logistic regression apply the sigmoid function to z = w·x + b?",
    options: [
      "To convert a raw score into a probability between 0 and 1",
      "To remove outliers from the dataset",
      "To increase the number of features",
      "To sort points alphabetically",
    ],
    correctIndex: 0,
    explanation:
      "Sigmoid squashes any real number into (0, 1), making the output interpretable as a class probability.",
  },
]

export function MLQuizEngine() {
  const [answers, setAnswers] = React.useState<Record<string, number>>({})
  const [submitted, setSubmitted] = React.useState(false)

  const answeredCount = Object.keys(answers).length
  const correctCount = QUESTIONS.filter((q) => answers[q.id] === q.correctIndex).length
  const scorePct = Math.round((correctCount / QUESTIONS.length) * 100)
  const passed = scorePct >= 70

  function handleReset() {
    setAnswers({})
    setSubmitted(false)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>ML Foundations Quick Quiz</CardTitle>
        <CardDescription>
          Check your understanding of supervised/unsupervised learning, MSE, logistic regression,
          and K-Means. Passing score: 70%.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {QUESTIONS.map((q, qIdx) => {
          const selected = answers[q.id]
          const isCorrect = selected === q.correctIndex
          return (
            <div key={q.id} className="space-y-2.5 rounded-xl border border-border p-4">
              <p className="text-sm font-semibold">
                {qIdx + 1}. {q.prompt}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((opt, idx) => {
                  const chosen = selected === idx
                  const highlightCorrect = submitted && idx === q.correctIndex
                  const highlightWrong = submitted && chosen && idx !== q.correctIndex
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                      className={cn(
                        "rounded-lg border px-3 py-2 text-left text-xs transition-colors sm:text-sm",
                        !submitted &&
                          chosen &&
                          "border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
                        !submitted && !chosen && "border-border hover:bg-muted/60",
                        highlightCorrect &&
                          "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                        highlightWrong &&
                          "border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                      )}
                    >
                      {opt}
                    </button>
                  )
                })}
              </div>
              {submitted && (
                <p
                  className={cn(
                    "flex items-start gap-2 rounded-md px-3 py-2 text-xs",
                    isCorrect
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                  )}
                >
                  {isCorrect ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                  ) : (
                    <XCircle className="mt-0.5 size-4 shrink-0" />
                  )}
                  <span>{q.explanation}</span>
                </p>
              )}
            </div>
          )
        })}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/60 pt-4">
          {submitted ? (
            <div className="text-sm font-medium">
              Score:{" "}
              <span className={passed ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600"}>
                {correctCount}/{QUESTIONS.length} ({scorePct}%)
              </span>{" "}
              — {passed ? "Passed!" : "Review the explanations and try again."}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {answeredCount} of {QUESTIONS.length} answered
            </p>
          )}

          <div className="flex gap-2">
            {submitted ? (
              <Button variant="outline" size="sm" onClick={handleReset}>
                <RotateCcw className="size-4" />
                Retry Quiz
              </Button>
            ) : (
              <Button
                size="sm"
                disabled={answeredCount < QUESTIONS.length}
                onClick={() => setSubmitted(true)}
                className="bg-indigo-600 text-white hover:bg-indigo-500"
              >
                Check Answers
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
