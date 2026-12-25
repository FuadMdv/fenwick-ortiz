import { CONFIDENCE_NAME } from "@/components/office/words";
import { readPaper, type Finding, type Paper, type PaperRow } from "./reading";
import styles from "./paper.module.css";

/** The client's paper on the desk. Beside each word the AI relied on stands what we know about it. */
export function PaperSheet({ paper }: { paper: Paper }) {
  const { rows, unplaced } = readPaper(paper);
  return (
    <div className={styles.desk}>
      {!paper.text ? (
        <div className={styles.blank}>
          <b>{paper.confidence ? "Only the reading was kept" : "No text could be read"}</b>
          <p>{paper.fileUrl ? "Open the file and look at it yourself." : paper.confidence ? "The text of this paper is not here any more." : "Ask the client for a clearer photo."}</p>
        </div>
      ) : (
        <ol>
          {rows.map((row, i) => (
            <li key={i} data-read={row.finding !== null || undefined}>
              <div>
                {row.label && <small>{row.label}</small>}
                <Value row={row} />
              </div>
              {row.finding && <Note finding={row.finding} />}
            </li>
          ))}
        </ol>
      )}
      {/* Without a confidence the AI never saw the paper, so there is nothing it failed to find. */}
      {paper.confidence && unplaced.length > 0 && <ul>{unplaced.map((finding) => <li key={finding.name}><Note finding={finding} /></li>)}</ul>}
      {paper.confidence && <p>AI confidence: {CONFIDENCE_NAME[paper.confidence].toLowerCase()}</p>}
    </div>
  );
}

function Value({ row: { value, found } }: { row: PaperRow }) {
  if (!found) return <span>{value}</span>;
  const at = value.indexOf(found);
  return <span>{value.slice(0, at)}<mark>{found}</mark>{value.slice(at + found.length)}</span>;
}

function Note({ finding: { name, verdict, isProblem, guess } }: { finding: Finding }) {
  return (
    <p className={styles.note} data-problem={isProblem || undefined}>
      <small>{guess ? `${name}, read as ${guess}` : name}</small>
      <b>{verdict}</b>
    </p>
  );
}
