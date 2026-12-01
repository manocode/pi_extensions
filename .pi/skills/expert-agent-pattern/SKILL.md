---
name: expert-agent-pattern
description: Implementation pattern for creating specialized sub-agents defined in project-local markdown files.
---

# Expert Agent Pattern

## 1. Storage Convention
Store each expert in its own directory for scalability and organization.
- **Path**: `.pi/subagents/{agent-name}/SUBAGENT.md`

## 2. Metadata Format
Use YAML frontmatter to make the agent discoverable and describe its purpose.
```yaml
---
name: Agent Name
description: Brief description of expertise.
---
```
The remaining markdown content serves as the agent's persistent **Context/Persona**.

## 3. Persona Enforcement
Construct the sub-agent's system prompt by combining metadata and context:
- **Template**: 
  `You are the ${name} sub-agent.`
  `Description: ${description}`
  `Context: ${markdownContent}`
  `Solve the following task carefully.`

## 4. Graceful Fallbacks
Model responses can occasionally be empty or fail in isolated sessions.
- **Detection**: Check `session.getLastAssistantText()`.
- **Fallback**: If null/empty, return a clear error message (e.g., `"No response from sub-agent."`) to allow the main agent to attempt a fallback or inform the user.
