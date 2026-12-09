import { type AngieMcpSdk } from '@elementor/editor-angie-sdk';
import { type McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import { AngieMcpAdapter } from '../adapters/angie-adapter';
import { type getRegisteredMcpServers } from '../mcp-registry';

type RegisteredServers = ReturnType< typeof getRegisteredMcpServers >;

const SERVER_KEYS = [ 'canvas', 'variables', 'interactions' ];

const createServers = (): RegisteredServers =>
	SERVER_KEYS.map( ( key ) => [ key, {} as McpServer, `${ key } description` ] );

const createSdk = ( registerLocalServer: jest.Mock ) => ( { registerLocalServer } ) as unknown as AngieMcpSdk;

describe( 'AngieMcpAdapter', () => {
	it( 'registers all servers without waiting for each one to finish', () => {
		// Arrange.
		const registerLocalServer = jest.fn< Promise< void >, [ { name: string } ] >( () => new Promise( () => {} ) );
		const adapter = new AngieMcpAdapter( createSdk( registerLocalServer ), createServers );

		// Act.
		void adapter.activate();

		// Assert.
		expect( registerLocalServer.mock.calls.map( ( [ config ] ) => config.name ) ).toEqual(
			SERVER_KEYS.map( ( key ) => `editor-${ key }` )
		);
	} );

	it( 'does not register a failed server again', async () => {
		// Arrange.
		const registerLocalServer = jest.fn().mockRejectedValue( new Error( 'Client creation request timed out' ) );
		const adapter = new AngieMcpAdapter( createSdk( registerLocalServer ), createServers );

		// Act.
		await adapter.activate();

		// Assert.
		expect( registerLocalServer ).toHaveBeenCalledTimes( SERVER_KEYS.length );
	} );
} );
