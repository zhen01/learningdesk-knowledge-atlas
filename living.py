"""Append-only concept assessment evidence, separate from source indexing."""
import json

def schema(c):
    c.execute("""CREATE TABLE IF NOT EXISTS concept_evidence(
        id INTEGER PRIMARY KEY, concept TEXT NOT NULL, level INTEGER NOT NULL,
        response TEXT NOT NULL, feedback TEXT NOT NULL, assessor TEXT NOT NULL,
        created TEXT DEFAULT CURRENT_TIMESTAMP)""")
    c.commit()

def state(c):
    return [dict(r) for r in c.execute("SELECT * FROM concept_evidence ORDER BY id DESC")]

def assess(c,p,assessor="self"):
    concept=p.get("concept")
    level=p.get("level")
    response=p.get("response","")
    feedback=p.get("feedback","")
    if not isinstance(concept,str) or not c.execute("SELECT 1 FROM nodes WHERE id=? AND kind='concept'",(concept,)).fetchone():
        raise ValueError("Choose an existing concept.")
    if type(level) is not int or not 0<=level<=5 or not isinstance(response,str) or not 1<=len(response.strip())<=20000:
        raise ValueError("Record evidence and a level from 0 to 5.")
    if not isinstance(feedback,str) or len(feedback)>20000 or (assessor=="codex" and not feedback.strip()):
        raise ValueError("AI assessments require written feedback.")
    c.execute("INSERT INTO concept_evidence(concept,level,response,feedback,assessor) VALUES(?,?,?,?,?)",(concept,level,response.strip(),feedback.strip(),assessor))
    return {"ok":True}

def pending(c):
    return [dict(r) for r in c.execute("""SELECT e.*,n.name,n.explanation FROM concept_evidence e JOIN nodes n ON n.id=e.concept
        WHERE e.assessor='self' AND e.id=(SELECT max(id) FROM concept_evidence WHERE concept=e.concept) ORDER BY e.id""")]

def review(c,p):
    c.execute("BEGIN IMMEDIATE")
    current=c.execute("SELECT * FROM concept_evidence WHERE concept=? ORDER BY id DESC LIMIT 1",(p.get("concept"),)).fetchone()
    if not current or current["assessor"]!="self" or current["id"]!=p.get("evidence_id"):
        raise ValueError("Evidence changed; refresh the assessment queue.")
    return assess(c,{"concept":current["concept"],"level":p.get("level"),"response":current["response"],"feedback":p.get("feedback")},"codex")
