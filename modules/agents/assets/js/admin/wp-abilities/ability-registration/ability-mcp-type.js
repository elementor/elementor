const VALID_MCP_TYPES = new Set( [ 'tool', 'resource', 'prompt' ] );

export function resolveAbilityMcpType( meta ) {
	const type = meta?.mcp?.type;
	if ( typeof type === 'string' && VALID_MCP_TYPES.has( type ) ) {
		return type;
	}
	return 'tool';
}

export function resolveAbilityUri( meta ) {
	const uri = meta?.uri;
	return typeof uri === 'string' && uri.trim().length > 0 ? uri.trim() : undefined;
}