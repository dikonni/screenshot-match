import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, RotateCcw, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageTitle, DemoNote, metadata } from "@/components/qadam/shared";
import {
  subjects,
  getSubject,
  levelNames,
  questions as defaultQuestions,
  type Question,
} from "@/lib/qadam/data";
import { useStore, readStore, updateStore, type Result } from "@/lib/qadam/storage";

export const Route = createFileRoute("/teacher")({
  head: () =>
    metadata("Мұғалім кабинеті", "Оқушылардың нәтижелерін қарап, QADAM тапсырмаларын өңде."),
  component: Teacher,
});

const levelOptions = [...levelNames, "АРНАЙЫ КЕЗЕҢ"];
const perLevel = (level: number) => (level === 6 ? 5 : 3);

/** Escape a value for CSV and neutralise spreadsheet formulas (names are user input). */
function csvCell(value: string | number) {
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function Teacher() {
  const store = useStore();
  const [notice, setNotice] = useState("");
  const [subject, setSubject] = useState<string>(subjects[0].id);
  const [level, setLevel] = useState(1);
  const [questionId, setQuestionId] = useState("");
  const [resultSubject, setResultSubject] = useState("all");
  const [resultGroup, setResultGroup] = useState("all");

  function say(text: string) {
    setNotice(text);
    setTimeout(() => setNotice(""), 3000);
  }

  // ---- results ----
  const groups = useMemo(
    () =>
      [...new Set(store.results.map((r) => r.student.group))].sort((a, b) =>
        a.localeCompare(b, "kk"),
      ),
    [store.results],
  );
  const filtered: Result[] = store.results
    .filter(
      (r) =>
        (resultSubject === "all" || r.subject === resultSubject) &&
        (resultGroup === "all" || r.student.group === resultGroup),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const students = new Set(filtered.map((r) => `${r.student.name}|${r.student.group}`)).size;
  const average = filtered.length
    ? Math.round((filtered.reduce((a, r) => a + r.score, 0) / filtered.length) * 10) / 10
    : 0;

  function exportCsv() {
    const header = [
      "Күні",
      "Оқушы",
      "Тобы",
      "Пән",
      "Деңгей",
      "Балл",
      "Дұрыс",
      "Қате",
      "Уақыт",
      "Режим",
    ];
    const lines = filtered.map((r) =>
      [
        r.date,
        r.student.name,
        r.student.group,
        getSubject(r.subject).name,
        r.level === 6 ? "Арнайы кезең" : r.level,
        r.score,
        r.correct,
        r.wrong,
        formatTime(r.seconds),
        r.mode === "group" ? "Топтық" : "Жеке",
      ]
        .map(csvCell)
        .join(","),
    );
    // BOM keeps Kazakh letters intact when the file is opened in Excel.
    const blob = new Blob(["\ufeff" + [header.map(csvCell).join(","), ...lines].join("\r\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "QADAM-results.csv";
    a.click();
    URL.revokeObjectURL(url);
    say("CSV файлы жүктелді");
  }

  function clearResults() {
    if (!window.confirm("Барлық сақталған нәтижелер өшіріледі. Жалғастырасың ба?")) return;
    updateStore({ results: [] });
    say("Нәтижелер тазаланды");
  }

  // ---- question editor ----
  const list = store.questions
    .filter((q) => q.subject === subject && q.level === level)
    .slice(0, perLevel(level));
  const current = list.find((q) => q.id === questionId) ?? list[0];

  function resetAllQuestions() {
    if (!window.confirm("Барлық тапсырмалар бастапқы нұсқасына қайтарылады. Жалғастырасың ба?"))
      return;
    updateStore({ questions: defaultQuestions });
    say("Тапсырмалар бастапқы күйіне қайтарылды");
  }

  function saveQuestion(next: Question) {
    updateStore({ questions: readStore().questions.map((q) => (q.id === next.id ? next : q)) });
    say("Тапсырма сақталды");
  }

  function resetQuestion(id: string) {
    const original = defaultQuestions.find((q) => q.id === id);
    if (!original) return;
    saveQuestion(original);
  }

  return (
    <div className="page">
      <PageTitle
        eyebrow="МҰҒАЛІМ КАБИНЕТІ"
        title="Мұғалім панелі"
        description="Оқушылардың нәтижелерін қара және тапсырмаларды өңде."
      />
      <DemoNote teacher />
      <div className="teacher-grid">
        <section className="teacher-form" aria-label="Тапсырманы өңдеу">
          <h2>Тапсырманы өңдеу</h2>
          <label>
            Пән
            <select
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setQuestionId("");
              }}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Деңгей
            <select
              value={level}
              onChange={(e) => {
                setLevel(Number(e.target.value));
                setQuestionId("");
              }}
            >
              {levelOptions.map((name, i) => (
                <option key={name} value={i + 1}>
                  {i < 5 ? `${i + 1}. ` : ""}
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Тапсырма
            <select value={current?.id ?? ""} onChange={(e) => setQuestionId(e.target.value)}>
              {list.map((q, i) => (
                <option key={q.id} value={q.id}>
                  {i + 1}. {q.text.length > 40 ? `${q.text.slice(0, 40)}…` : q.text}
                </option>
              ))}
            </select>
          </label>
          {current ? (
            <QuestionEditor
              key={`${current.id}|${current.text}|${current.answer}|${current.explanation}|${current.options.join("|")}`}
              question={current}
              onSave={saveQuestion}
              onReset={() => resetQuestion(current.id)}
            />
          ) : (
            <p className="form-error">Бұл деңгейде тапсырма жоқ.</p>
          )}
          <Button type="button" variant="ghost" onClick={resetAllQuestions}>
            <RotateCcw />
            Барлық тапсырманы бастапқы күйге қайтару
          </Button>
        </section>

        <section aria-label="Оқушылар нәтижелері">
          <div className="filters">
            <select
              aria-label="Пән бойынша сүзу"
              value={resultSubject}
              onChange={(e) => setResultSubject(e.target.value)}
            >
              <option value="all">Барлық пәндер</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Топ бойынша сүзу"
              value={resultGroup}
              onChange={(e) => setResultGroup(e.target.value)}
            >
              <option value="all">Барлық топтар</option>
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div className="result-stats">
            {[
              [String(filtered.length), "Әрекет саны"],
              [String(students), "Оқушы саны"],
              [String(average), "Орташа балл"],
            ].map(([value, label]) => (
              <div className="result-stat" key={label}>
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          {filtered.length ? (
            <div className="table-wrap mt-6">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Күні</th>
                    <th>Оқушы</th>
                    <th>Тобы</th>
                    <th>Пән</th>
                    <th>Деңгей</th>
                    <th>Балл</th>
                    <th>Уақыт</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, 100).map((r) => (
                    <tr key={r.id}>
                      <td>
                        {new Date(r.date).toLocaleString("kk-KZ", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </td>
                      <td>{r.student.name}</td>
                      <td>{r.student.group}</td>
                      <td>{getSubject(r.subject).name}</td>
                      <td>{r.level === 6 ? "Арнайы" : r.level}</td>
                      <td>
                        <strong>{r.score}</strong> / {r.level === 6 ? 50 : 25}
                      </td>
                      <td>{formatTime(r.seconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="qr-caption mt-6">Әзірге сақталған нәтиже жоқ.</p>
          )}
          {filtered.length > 100 && (
            <p className="qr-caption">Соңғы 100 жазба көрсетілді. Толық тізім CSV файлында.</p>
          )}
          <div className="actions mt-6">
            <Button variant="outline" disabled={!filtered.length} onClick={exportCsv}>
              <Download />
              CSV жүктеу
            </Button>
            <Button variant="outline" disabled={!store.results.length} onClick={clearResults}>
              <Trash2 />
              Нәтижелерді тазалау
            </Button>
          </div>
        </section>
      </div>
      {notice && (
        <div className="status-message" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}

function QuestionEditor({
  question,
  onSave,
  onReset,
}: {
  question: Question;
  onSave: (q: Question) => void;
  onReset: () => void;
}) {
  const choice = question.options.length > 0;
  const [text, setText] = useState(question.text);
  const [options, setOptions] = useState<string[]>(question.options);
  const [answerIndex, setAnswerIndex] = useState(
    Math.max(0, question.options.indexOf(question.answer)),
  );
  const [shortAnswer, setShortAnswer] = useState(question.answer);
  const [explanation, setExplanation] = useState(question.explanation);
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const cleanOptions = options.map((o) => o.trim());
    if (text.trim().length < 3) return setError("Сұрақ мәтіні тым қысқа.");
    if (choice) {
      if (cleanOptions.some((o) => !o)) return setError("Барлық жауап нұсқасын толтыр.");
      if (new Set(cleanOptions.map((o) => o.toLowerCase())).size !== cleanOptions.length)
        return setError("Жауап нұсқалары қайталанбауы керек.");
    } else if (!shortAnswer.trim()) {
      return setError("Дұрыс жауапты жаз.");
    }
    setError("");
    onSave({
      ...question,
      text: text.trim(),
      options: choice ? cleanOptions : [],
      answer: choice ? (cleanOptions[answerIndex] ?? cleanOptions[0] ?? "") : shortAnswer.trim(),
      explanation: explanation.trim(),
    });
  }

  return (
    <form className="grid gap-3" onSubmit={submit}>
      <label>
        Сұрақ мәтіні
        <textarea rows={3} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} />
      </label>
      {choice ? (
        <fieldset className="grid gap-3">
          <legend className="text-xs text-muted-foreground">
            Жауап нұсқалары (дұрысын белгіле)
          </legend>
          {options.map((option, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="radio"
                name="correct"
                checked={answerIndex === i}
                onChange={() => setAnswerIndex(i)}
                aria-label={`${["A", "B", "C", "D"][i]} — дұрыс жауап`}
                style={{ width: "auto" }}
              />
              <input
                value={option}
                maxLength={80}
                aria-label={`${["A", "B", "C", "D"][i]} нұсқасы`}
                onChange={(e) => setOptions(options.map((o, j) => (j === i ? e.target.value : o)))}
              />
            </div>
          ))}
        </fieldset>
      ) : (
        <label>
          Дұрыс жауап
          <input
            value={shortAnswer}
            maxLength={60}
            onChange={(e) => setShortAnswer(e.target.value)}
          />
        </label>
      )}
      <label>
        Түсіндірме
        <textarea
          rows={2}
          value={explanation}
          maxLength={300}
          onChange={(e) => setExplanation(e.target.value)}
        />
      </label>
      <p className="qr-caption">
        Балл: {question.points} (бекітілген, деңгейдің жалпы баллы өзгермейді)
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <Button type="submit">
          <Save />
          Сақтау
        </Button>
        <Button type="button" variant="outline" onClick={onReset}>
          <RotateCcw />
          Бастапқы нұсқа
        </Button>
      </div>
    </form>
  );
}
