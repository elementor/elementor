const CAPABILITY_KEYS = {
	tool: 'tools',
	resource: 'resources',
	prompt: 'prompts',
};

export function buildCategoryServerCapabilities( abilities ) {
	const capabilities = {};

	for ( const ability of abilities ) {
		const key = CAPABILITY_KEYS[ ability.mcpType ];
		capabilities[ key ] = {};
	}

	return capabilities;
}
