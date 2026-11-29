const VALID_MCP_TYPES = new Set( [ 'tool', 'resource', 'prompt' ] );

export function resolveAbilityMcpType( meta ) {
	const type = meta?.mcp?.type;
	if ( 'string' === typeof type && VALID_MCP_TYPES.has( type ) ) {
		return type;
	}
	return 'tool';
}

export function resolveAbilityUri( meta ) {
	const uri = meta?.uri;
	return 'string' === typeof uri && uri.trim().length > 0 ? uri.trim() : undefined;
}
