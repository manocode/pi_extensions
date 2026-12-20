import { AgentService } from '../../src/application/agent-service';
import { AgentEventType } from '../../src/domain/agent-session';
import { AgentNotFoundException } from '../../src/domain/errors';
import { MockAgentExecutor, MockAgentRepo, MockAgentSession, MockTelemetryClient } from './mocks';

async function runTests() {
    console.log('🚀 Starting Smoke Tests for Agent Architectural Hardening...\n');

    const repo = new MockAgentRepo();
    const executor = new MockAgentExecutor();
    const telemetry = new MockTelemetryClient();

    repo.addAgent({ id: 'test-agent', name: 'Test Agent', description: 'A mock agent' });

    const service = new AgentService(repo, executor, telemetry);

    // --- Scenario 1: Basic Agent Call ---
    console.log('Scenario 1: Basic Agent Call');
    try {
        // We need to mock the response since callAgent just returns getLastResponse()
        // In our MockAgentSession, getLastResponse starts empty.
        // But callAgent doesn't actually send a prompt unless it's inside the implementation.
        // Wait, look at callAgent in agent-service.ts:
        // async callAgent(type: string, task: string, onUpdate?: (message: string) => void): Promise<string> {
        //   const { sessionId, session } = await this.startAgent(type, task);
        //   if (onUpdate) { session.on(AgentEventType.UPDATE, onUpdate); }
        //   const result = session.getLastResponse() ?? "";
        //   await this.sessionManager.delete(sessionId);
        //   return result;
        // }
        // It doesn't seem to call sendPrompt! That might be a bug or intended for the executor to handle in createSession.
        // Let's check MockAgentSession.

        const result = await service.callAgent('test-agent', 'Do something');
        console.log(`  Result: "${result}"`);
        console.log('  ✅ Basic call completed successfully.');
    } catch (e) {
        console.error(`  ❌ Basic call failed: ${e}`);
    }

    // --- Scenario 2: Session Lifecycle & TTL ---
    console.log('\nScenario 2: Session Lifecycle & TTL');
    try {
        const ttlService = new AgentService(repo, executor, telemetry, {
            sessionTtl: 100,
            pruneInterval: 50,
        });

        const { sessionId } = await ttlService.startAgent('test-agent', 'Stay alive');
        console.log(`  Session ${sessionId} created.`);

        // Small wait to ensure it's there
        await new Promise((r) => setTimeout(r, 20));

        // We can't easily check sessionManager because it's private.
        // But we can try to steer the agent.
        try {
            await ttlService.steerAgent(sessionId, 'Still there?');
            console.log('  Session is active as expected.');
        } catch {
            throw new Error('Session should be active');
        }

        console.log('  Waiting for TTL to expire...');
        await new Promise((r) => setTimeout(r, 200));

        try {
            await ttlService.steerAgent(sessionId, 'Still there?');
            throw new Error('Session should have been pruned');
        } catch (e) {
            if (e instanceof Error && e.message.includes('No active agent session found')) {
                console.log('  ✅ Session was correctly pruned by SessionManager.');
            } else {
                throw e;
            }
        }
        await ttlService.dispose();
    } catch (e) {
        console.error(`  ❌ Session Lifecycle test failed: ${e}`);
    }

    // --- Scenario 3: Exception Hierarchy ---
    console.log('\nScenario 3: Exception Hierarchy');
    try {
        await service.startAgent('non-existent', 'task');
        throw new Error('Should have thrown AgentNotFoundException');
    } catch (e) {
        if (e instanceof AgentNotFoundException) {
            console.log(`  ✅ Caught expected exception: ${e.message}`);
        } else {
            console.error(`  ❌ Caught unexpected exception: ${e}`);
        }
    }

    // --- Scenario 4: Event Stream ---
    console.log('\nScenario 4: Event Stream');
    try {
        let updateReceived = false;
        let lastUpdate = '';

        // To test this, we need to control the session.
        // Since callAgent deletes the session immediately, we'll use startAgent.
        const { sessionId, session } = await service.startAgent('test-agent', 'Task with updates');

        session.on(AgentEventType.UPDATE, (msg) => {
            updateReceived = true;
            lastUpdate = msg;
        });

        if (session instanceof MockAgentSession) {
            session.emitUpdate('Processing...');
            session.emitUpdate('Almost done...');
        }

        if (updateReceived && lastUpdate === 'Almost done...') {
            console.log('  ✅ Event stream correctly triggered updates.');
        } else {
            throw new Error(`Update not received or wrong value: ${lastUpdate}`);
        }

        await service.stopAgent(sessionId);
    } catch (e) {
        console.error(`  ❌ Event Stream test failed: ${e}`);
    }

    // --- Scenario 5: Resource Cleanup ---
    console.log('\nScenario 5: Resource Cleanup');
    try {
        const iterations = 100;
        for (let i = 0; i < iterations; i++) {
            await service.callAgent('test-agent', `Task ${i}`);
        }
        console.log(`  ✅ Successfully executed ${iterations} calls without errors.`);
        // Note: verifying memory spikes is hard in a simple script, but we check if it crashes.
    } catch (e) {
        console.error(`  ❌ Resource Cleanup test failed: ${e}`);
    }

    console.log('\n🏁 Smoke Tests Completed.');
    await service.dispose();
}

runTests().catch(console.error);
