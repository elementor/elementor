const ABILITY_TOOL_BEHAVIOR = `### Tools
- Each tool's \`inputSchema\` reflects the ability's real input_schema. Construct inputs to match it.
- If a tool's only input field is \`input: unknown\`, the site did not expose a usable JSON Schema for that ability — construct the input based on the tool's description and label.
- Destructive abilities require a \`confirmationMessage\` argument; readonly and default abilities do not.
- The WordPress site enforces permissions per-ability. A \`403\` or \`ability_invalid_permissions\` error means the current user is not allowed to run that ability — surface this to the user rather than retrying.`;

function buildResourcesSection( slug ) {
	const serverName = buildCategorySdkServerName( slug );
	return `### Resources
- This server exposes read-only abilities as MCP resources, not tools.
- Fetch them via \`requiredResources\` using the full URI \`${ serverName }__{resource-uri}\`, where \`{resource-uri}\` comes from resources/list (for example, \`${ serverName }__wordpress://angie-resource/environment-info\`).
- Do not substitute a tool from another \`wp-abilities-*\` server when the user asks for a resource registered here.`;
}

const ABILITY_PROMPT_BEHAVIOR = `### Prompts
- This server exposes WordPress abilities as MCP prompts. Discover them via prompts/list and use the registered prompt names.`;

export const WP_ABILITIES_CATEGORY_SERVER_PREFIX = 'wp-abilities-';

export function buildCategorySdkServerName( slug ) {
	return `${ WP_ABILITIES_CATEGORY_SERVER_PREFIX }${ slug }`;
}

export function buildCategoryMcpServerInternalName( slug ) {
	return `${ buildCategorySdkServerName( slug ) }-server`;
}

export function buildCategoryServerTitle( label ) {
	return `WP Abilities: ${ label }`;
}

export function buildCategoryServerInstructions( metadata, capabilities ) {
	const categoryIntro = metadata.description.trim().length > 0
		? metadata.description.trim()
		: `Abilities in the "${ metadata.label }" category (${ metadata.slug }).`;

	const sections = [
		`## WordPress Abilities — ${ metadata.label }`,
		'',
		categoryIntro,
	];

	if ( capabilities.tools ) {
		sections.push( '', ABILITY_TOOL_BEHAVIOR );
	}
	if ( capabilities.resources ) {
		sections.push( '', buildResourcesSection( metadata.slug ) );
	}
	if ( capabilities.prompts ) {
		sections.push( '', ABILITY_PROMPT_BEHAVIOR );
	}

	return sections.join( '\n' );
}

export function toCategoryServerMetadata( slug, label, description ) {
	return {
		slug,
		label: label ?? slug,
		description: description ?? '',
	};
}
