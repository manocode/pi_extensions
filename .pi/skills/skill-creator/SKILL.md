---
name: skill-creator
description: Standardized process for creating and updating skills in .pi/skills/, ensuring high-signal, concise context for LLMs.
---
# Skill Creator Skill

This skill provides a standardized process for defining, implementing, and refining skills within the `.pi/skills/` directory.

## Objective
To expand the agent's capability set by adding high-signal instructions that minimize token waste and maximize task precision.

## Skill Anatomy
A skill consists of a dedicated directory containing a `SKILL.md` file.
- **Path**: `.pi/skills/<skill-name>/SKILL.md`
- **Frontmatter**: A YAML block with `name` and `description`.
- **Core Content**: 
    - **Objective**: The "Why" and the "What".
    - **Guidelines**: The constraints, rules, and standards.
    - **Process/Steps**: The sequential "How".
    - **Verification**: How to know the task was done correctly.

## Principles of Sharp LLM Context
To ensure skills are "sharp and concise," adhere to these constraints:

### 1. Information Density
- **Imperative Mood**: Use direct commands. ("Verify the diff" instead of "The agent should verify the diff").
- **Eliminate Fluff**: Remove phrases like "It is important to," "Please ensure," or "The goal of this section is."
- **Bullet Points**: Use lists for constraints and steps; avoid long paragraphs.

### 2. Structural Precision
- **Explicit Constraints**: Clearly state what NOT to do (e.g., "Do NOT use `cat` for large files").
- **Templating**: Provide concrete examples or "Gold Standard" templates for expected outputs.
- **Cross-References**: Link to other relevant skills or docs (e.g., "Follow the naming convention in `agent-creator`").

### 3. Iterative Refinement
- **Bloat Audit**: Regularly review skills to remove redundant instructions.
- **Signal-to-Noise**: If a guideline is rarely triggered or ignored, either sharpen it or remove it.

## Creation Process
1. **Identify Gap**: Determine what specialized knowledge or process is missing.
2. **Define Gold Standard**: Document what a "perfect" result looks like for this skill.
3. **Draft `SKILL.md`**: Write the content following the "Sharp Context" principles.
4. **Implementation**: 
    - Create directory: `.pi/skills/<skill-name>/`
    - Write file: `SKILL.md`

## Update Process
1. **Analyze Performance**: Identify where the LLM is failing or being too verbose when using the skill.
2. **Refactor**: Apply "Sharp Context" principles to condense and clarify the instructions.
3. **Verify**: Run a task requiring the skill and compare the output against the "Gold Standard."

## Verification
A skill is correctly implemented if:
- [ ] It resides in `.pi/skills/<skill-name>/SKILL.md`.
- [ ] It has a valid frontmatter block.
- [ ] The instructions are written in the imperative mood.
- [ ] There is zero conversational fluff.
