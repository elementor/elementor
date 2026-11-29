import { getMethodLiteral } from '@modelcontextprotocol/sdk/server/zod-json-schema-compat.js';
import {
	CallToolRequestSchema,
	ErrorCode,
	GetPromptRequestSchema,
	ListPromptsRequestSchema,
	ListToolsRequestSchema,
	McpError,
} from '@modelcontextprotocol/sdk/types.js';
import {
	promptArgumentsFromJsonSchema,
	validateAgainstJsonSchema,
} from '../ability-schema/ability-json-schema';
import { createLogger } from '../logger';

const logger = createLogger();

const registryByServer = new WeakMap();

function getRegistry( server ) {
	let registry = registryByServer.get( server );
	if ( ! registry ) {
		registry = { tools: {}, prompts: {}, handlersInstalled: false };
		registryByServer.set( server, registry );
	}
	return registry;
}

export function registerAbilityToolDefinition( server, tool ) {
	getRegistry( server ).tools[ tool.name ] = tool;
}

export function registerAbilityPromptDefinition( server, prompt ) {
	getRegistry( server ).prompts[ prompt.name ] = prompt;
}

export function getRegisteredAbilityTools( server ) {
	return getRegistry( server ).tools;
}

function warnOnOutputSchemaMismatch( tool, result ) {
	if ( ! tool.outputSchema ) {
		return;
	}
	if ( ! result.structuredContent ) {
		logger.warn( 'Ability declares an output schema but returned no structured content', { tool: tool.name } );
		return;
	}
	try {
		validateAgainstJsonSchema( tool.outputSchema, result.structuredContent, `tool ${ tool.name } structured output` );
	} catch ( error ) {
		logger.warn( 'Ability output did not match its declared output schema; passing result through', {
			tool: tool.name,
			reason: error instanceof Error ? error.message : String( error ),
		} );
	}
}

export function installAbilityMcpHandlers( server ) {
	const registry = getRegistry( server );
	if ( registry.handlersInstalled ) {
		return;
	}

	const protocolServer = server.server;
	const hasTools = Object.keys( registry.tools ).length > 0;
	const hasPrompts = Object.keys( registry.prompts ).length > 0;

	if ( hasTools ) {
		protocolServer.assertCanSetRequestHandler( getMethodLiteral( ListToolsRequestSchema ) );
		protocolServer.assertCanSetRequestHandler( getMethodLiteral( CallToolRequestSchema ) );
		protocolServer.registerCapabilities( { tools: { listChanged: true } } );
		protocolServer.setRequestHandler( ListToolsRequestSchema, () => ( {
			tools: Object.values( registry.tools )
				.filter( ( tool ) => tool.enabled )
				.map( ( tool ) => {
					const definition = {
						name: tool.name,
						title: tool.title,
						description: tool.description,
						inputSchema: tool.inputSchema,
						annotations: tool.annotations,
						_meta: tool._meta,
					};
					if ( tool.outputSchema ) {
						definition.outputSchema = tool.outputSchema;
					}
					return definition;
				} ),
		} ) );
		protocolServer.setRequestHandler( CallToolRequestSchema, async ( request ) => {
			const tool = registry.tools[ request.params.name ];
			if ( ! tool ) {
				throw new McpError( ErrorCode.InvalidParams, `Tool ${ request.params.name } not found` );
			}
			if ( ! tool.enabled ) {
				throw new McpError( ErrorCode.InvalidParams, `Tool ${ request.params.name } disabled` );
			}

			let args;
			try {
				args = validateAgainstJsonSchema(
					tool.inputSchema,
					request.params.arguments ?? {},
					`tool ${ tool.name }`,
				);
			} catch ( error ) {
				const message = error instanceof Error ? error.message : String( error );
				throw new McpError( ErrorCode.InvalidParams, `Input validation error: ${ message }` );
			}

			const result = await tool.handler( args );

			if ( 'content' in result && ! result.isError ) {
				warnOnOutputSchemaMismatch( tool, result );
			}

			return result;
		} );
	}

	if ( hasPrompts ) {
		protocolServer.assertCanSetRequestHandler( getMethodLiteral( ListPromptsRequestSchema ) );
		protocolServer.assertCanSetRequestHandler( getMethodLiteral( GetPromptRequestSchema ) );
		protocolServer.registerCapabilities( { prompts: { listChanged: true } } );
		protocolServer.setRequestHandler( ListPromptsRequestSchema, () => ( {
			prompts: Object.values( registry.prompts )
				.filter( ( prompt ) => prompt.enabled )
				.map( ( prompt ) => ( {
					name: prompt.name,
					title: prompt.title,
					description: prompt.description,
					arguments: promptArgumentsFromJsonSchema( prompt.argsSchema ),
				} ) ),
		} ) );
		protocolServer.setRequestHandler( GetPromptRequestSchema, async ( request ) => {
			const prompt = registry.prompts[ request.params.name ];
			if ( ! prompt ) {
				throw new McpError( ErrorCode.InvalidParams, `Prompt ${ request.params.name } not found` );
			}
			if ( ! prompt.enabled ) {
				throw new McpError( ErrorCode.InvalidParams, `Prompt ${ request.params.name } disabled` );
			}

			let args = {};
			if ( prompt.argsSchema ) {
				try {
					args = validateAgainstJsonSchema(
						prompt.argsSchema,
						request.params.arguments ?? {},
						`prompt ${ prompt.name }`,
					);
				} catch ( error ) {
					const message = error instanceof Error ? error.message : String( error );
					throw new McpError( ErrorCode.InvalidParams, `Invalid arguments for prompt ${ prompt.name }: ${ message }` );
				}
			}

			return prompt.handler( args );
		} );
	}

	registry.handlersInstalled = true;
}
