const VALID_MCP_TYPES = new Set( [ 'tool', 'resource', 'prompt' ] );

export function resolveAbilityMcpType( meta ) {
	const type = meta?.mcp?.type;
	if ( 'string' === typeof type && VALID_MCP_TYPES.has( type ) ) {
		return type;
	}
	return 'tool';
}

export function readOptionalString( value ) {
	return 'string' === typeof value && value.trim().length > 0 ? value.trim() : undefined;
}

export function resolveAbilityUri( meta ) {
	return readOptionalString( meta?.mcp?.uri ) ?? readOptionalString( meta?.uri );
}
