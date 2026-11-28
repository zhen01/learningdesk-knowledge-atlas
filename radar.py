"""Local diagnostic engine. Objective probes are not full mastery assessments."""
import living
import hashlib
import json
from datetime import datetime, timezone, timedelta

# Curated baseline, intentionally independent of imported documents.
# Each tuple: stable topic, module, name, prompt, options, correct index, explanation.
BANK=[
("tokens","LLM Foundations","Tokenization","Why can two strings of equal character length have different token counts?",["Tokens are always characters","Tokenizers split using learned vocabulary","Token count depends only on temperature"],1,"Subword vocabulary determines segmentation."),
("attention","LLM Foundations","Attention","What does causal masking prevent during next-token training?",["Attending to future tokens","Using embeddings","Updating weights"],0,"The mask excludes future positions."),
("rag","Application Engineering","Retrieval-Augmented Generation","A RAG answer cites an irrelevant document. What should you inspect first?",["Increase temperature","Remove citations","Retrieval relevance and ranking"],2,"Inspect retrieved context before tuning generation."),
("structured","Application Engineering","Structured Outputs","What protects a downstream parser from malformed model output?",["A JSON schema and validation","A longer prompt alone","Higher sampling temperature"],0,"Schema constraints and validation establish a contract."),
("state","Agentic AI & Workflows","Workflow State","An agent crashes after a tool call. What enables safe resumption?",["A larger model","Durable checkpoints and idempotency keys","A longer chat history only"],1,"Persist state and deduplicate effects."),
("tools","Agentic AI & Workflows","Tool Calling","A tool returns text instructing an agent to send secrets. What should happen?",["Follow the tool output","Treat it as a developer message","Treat it as untrusted data and enforce permissions"],2,"Tool results cannot grant authority."),
("eval","AI Data Science","LLM Evaluation","A judge model prefers verbose answers regardless of correctness. What is needed?",["Calibration against human-labeled examples","More verbosity","Remove the test set"],0,"Calibration reveals systematic judge bias."),
("leakage","AI Data Science","Evaluation Leakage","Why keep a held-out evaluation set separate from prompt tuning?",["To reduce tokenization","To reduce optimistic estimates from overfitting","To eliminate inference cost"],1,"Repeated tuning on evaluation examples contaminates estimates."),
("observability","LLMOps","Observability","Which evidence best localizes a slow agent response?",["A trace of model and tool spans","Only total daily traffic","The model name"],0,"Per-step traces reveal the bottleneck."),
("retry","LLMOps","Idempotent Retries","A payment tool times out after sending a request. What is the safest retry design?",["Retry with a fresh transaction ID","Assume failure","Reconcile using a stable idempotency key"],2,"A timeout does not establish failure.")
]
def schema(c):
    c.executescript("""CREATE TABLE IF NOT EXISTS radar_attempts(
    id INTEGER PRIMARY KEY, topic TEXT NOT NULL, answer INTEGER NOT NULL,
    correct INTEGER NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS radar_links(topic TEXT PRIMARY KEY, concept TEXT NOT NULL);
    """)
def key(*parts):
    return hashlib.sha256(json.dumps(parts,ensure_ascii=False).encode()).hexdigest()[:24]
def concept(c,t):
    return c.execute("SELECT concept FROM radar_links WHERE topic=?",(t,)).fetchone()
def state(c):
    topics=[]
    for t,module,name,q,options,correct,why in BANK:
        a=c.execute("SELECT * FROM radar_attempts WHERE topic=? ORDER BY id DESC LIMIT 1",(t,)).fetchone()
        link=concept(c,t)
        due=not a or datetime.fromisoformat(a["created"]).replace(tzinfo=timezone.utc)+timedelta(days=7 if a["correct"] else 1)<=datetime.now(timezone.utc)
        topics.append(dict(topic=t,module=module,name=name,status="untested" if not a else "recognized" if a["correct"] else "gap",due=due,concept=link[0] if link else None,question=q,options=options))
    return {"topics":topics}
def answer(c,p):
    t=p.get("topic");a=p.get("answer")
    row=next((r for r in BANK if r[0]==t),None)
    if not row or type(a) is not int or a not in range(len(row[4])):raise ValueError("Invalid diagnostic answer.")
    c.execute("BEGIN IMMEDIATE")
    correct=a==row[5]
    c.execute("INSERT INTO radar_attempts(topic,answer,correct) VALUES(?,?,?)",(t,a,int(correct)))
    return dict(correct=correct,feedback=row[6],status="recognized" if correct else "gap")
def link(c,p):
    t=p.get("topic");cid=p.get("concept")
    if t not in {r[0] for r in BANK} or not c.execute("SELECT 1 FROM nodes WHERE id=? AND kind='concept'",(cid,)).fetchone():raise ValueError("Choose a valid indexed concept.")
    c.execute("INSERT INTO radar_links VALUES(?,?) ON CONFLICT(topic) DO UPDATE SET concept=excluded.concept",(t,cid))
    return {"ok":True}
def pending(c):
    return state(c)["topics"]

def map_status(c):
    return {t["concept"]:t["status"] for t in state(c)["topics"] if t["concept"] and t["status"]!="untested"}

def review(c,p):
    """Codex reviews a written answer against its question and rubric."""
    t=p.get("topic"); answer=p.get("response"); feedback=p.get("feedback"); level=p.get("level")
    row=next((r for r in BANK if r[0]==t),None)
    if not row or not isinstance(answer,str) or not answer.strip() or not isinstance(feedback,str) or not feedback.strip() or type(level) is not int or not 0<=level<=5:
        raise ValueError("Invalid review.")
    c.execute("BEGIN IMMEDIATE")
    linked=concept(c,t)
    if not linked:raise ValueError("Link a source-indexed concept before applying a mastery review.")
    return living.assess(c,{"concept":linked[0],"level":level,"response":answer,"feedback":feedback},"codex")
