import { type AngieMcpSdk } from '@elementor/editor-angie-sdk';

import { type getRegisteredMcpServers as _getRegisteredMcpServers } from '../mcp-registry';
import { toMCPTitle } from '../utils/to-mcp-title';
import { type IMcpRegistrationAdapter } from './types';

export class AngieMcpAdapter implements IMcpRegistrationAdapter {
	constructor(
		private readonly sdk: AngieMcpSdk,
		private readonly getRegisteredMcpServers: typeof _getRegisteredMcpServers
	) {}

	async activate(): Promise< void > {
		// No waitForReady() here: registerLocalServer queues the server and the SDK flushes
		// the queue once Angie reports ready.
		// Failures are not retried: every call adds a queue entry, and the SDK already re-sends
		// the whole queue when Angie posts a refresh ping (e.g. after sign-in).
		await Promise.allSettled(
			this.getRegisteredMcpServers().map( ( [ key, mcpServer, description ] ) =>
				this.sdk.registerLocalServer( {
					title: toMCPTitle( key ),
					name: `editor-${ key }`,
					server: mcpServer,
					version: '1.0.0',
					description,
				} )
			)
		);
	}

	onToolRegistered(): void {
		// Angie tools are registered via McpServer (at activate time).
	}

	onResourceRegistered(): void {
		// Resources are registered on the McpServer instance directly.
	}

	sendResourceUpdated(): void {
		// Resource update notifications are sent via MCPRegistryEntry.sendResourceUpdated.
	}
}
