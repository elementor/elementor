import { DOCUMENT_STRUCTURE_URI, WIDGET_SCHEMA_URI } from '@elementor/editor-canvas';
import { type Document, getCurrentDocument, getV1DocumentsManager } from '@elementor/editor-documents';
import { getContainer, getWidgetsCache, type V1ElementData } from '@elementor/editor-elements';
import { type MCPRegistryEntry, toolPrompts } from '@elementor/editor-mcp';
import { __privateRunCommand as runCommand } from '@elementor/editor-v1-adapters';
import { AxiosError, type HttpResponse, httpService } from '@elementor/http-client';
import { z } from '@elementor/schema';
import { generateUniqueId } from '@elementor/utils';

import { componentsSelectors } from '../../store/selectors';
import { type OverridableProps } from '../../types';
import { trackComponentEvent } from '../../utils/tracking';
import { createUnpublishedComponent } from '../store/actions/create-unpublished-component';
import { COMPONENTS_LIST_URI } from './components-list-resource';
import { buildAndValidateComponentLocally, type OverridablePropsInput } from './legacy-create-component';

const MCP_PROXY_URL = 'elementor/v1/mcp-proxy';
const TOOL_NAME = 'manage-component';
const DOCUMENT_SAVE_IN_PROGRESS = 'Document already in save progress';
const DOCUMENT_NOT_EDITABLE = 'Document is not editable';
const AUTOSAVE_WAIT_MS = 5000;
const AUTOSAVE_POLL_MS = 50;

const SERVER_DRY_RUN_UNAVAILABLE_CODES = [ 'dry_run_unsupported', 'unknown_tool', 'rest_no_route' ];

type ComponentDryRunResponse = {
	uid: string;
	title: string;
	elements: V1ElementData[];
	settings?: { overridable_props?: OverridableProps };
};

const InputSchema = {
	action: z
		.enum( [ 'save', 'get' ] )
		.describe(
			'The operation to perform: ' +
				'"get" - retrieve a specific component by UID; ' +
				'"save" - create a new component from an existing element.'
		),
	element_id: z
		.string()
		.optional()
		.describe(
			'[Required for "save"] The unique identifier of the element to save as a component. ' +
				'Use the "list-elements" tool to find available element IDs in the current document.'
		),
	component_name: z
		.string()
		.optional()
		.describe(
			'[Required for "save"] The name for the new component. Should be descriptive and unique among existing components. Must be unique among all components.'
		),
	overridable_props: z
		.object( {
			props: z.record(
				z.object( {
					elementId: z
						.string()
						.describe( 'The id of the child element that you want to override its settings' ),
					propKey: z
						.string()
						.describe(
							'The property key of the child element that you want to override its settings (e.g., "text", "url", "tag"). To get the available propKeys for an element, use the "get-element-type-config" tool.'
						),
					label: z
						.string()
						.describe(
							'A unique, user-friendly display name for this property (e.g., "Hero Headline", "CTA Button Text"). Must be unique within the same component.'
						),
					group: z.string().optional().describe( 'Non unique, optional property grouping' ),
				} )
			),
		} )
		.optional()
		.describe(
			'[Optional for "save"] Overridable properties configuration. Specify which CHILD element properties can be customized. ' +
				'Only elementId and propKey are required; To get the available propKeys for a child element you must use the "get-element-type-config" tool.'
		),
	groups: z
		.array( z.string() )
		.describe( '[Optional for "save"] Property Groups, by order, unique values' )
		.optional(),
	component_uid: z
		.string()
		.optional()
		.describe( '[Required for "get"] The unique identifier of the component to retrieve.' ),
};

const OutputSchema = {
	message: z.string().optional().describe( 'Additional information about the operation result' ),
	component_uid: z
		.string()
		.optional()
		.describe( 'The unique identifier of the newly created component (only present on "save" success)' ),
	component: z
		.object( {
			uid: z.string(),
			name: z.string(),
			status: z.enum( [ 'published', 'unpublished' ] ),
			id: z.number().optional(),
			overridableProps: z.unknown().optional(),
			elements: z
				.array( z.any() )
				.optional()
				.describe( 'The elements of the component (only when component is unpublished)' ),
		} )
		.optional()
		.describe( 'The requested component data (only present on "get")' ),
};

export const ERROR_MESSAGES = {
	ELEMENT_NOT_FOUND: "Element not found. Use 'list-elements' to get valid element IDs.",
	ELEMENT_NOT_ONE_OF_TYPES: ( validTypes: string[] ) =>
		`Element is not one of the following types: ${ validTypes.join( ', ' ) }`,
	ELEMENT_IS_LOCKED: 'Cannot save a locked element as a component.',
	COMPONENT_NOT_FOUND: ( uid: string ) => `Component with UID "${ uid }" not found.`,
	MISSING_ELEMENT_ID: 'element_id is required for the "save" action.',
	MISSING_COMPONENT_NAME: 'component_name is required for the "save" action.',
	MISSING_COMPONENT_UID: 'component_uid is required for the "get" action.',
	NO_OPEN_DOCUMENT: 'No document is open in the editor. Open the page that contains the element and try again.',
};

export const handleManageComponent = async ( params: z.infer< z.ZodObject< typeof InputSchema > > ) => {
	const { action } = params;

	switch ( action ) {
		case 'get':
			return handleGet( params );
		case 'save':
			return handleSave( params );
	}
};

async function handleGet( params: z.infer< z.ZodObject< typeof InputSchema > > ) {
	const { component_uid: componentUid } = params;

	if ( ! componentUid ) {
		throw new Error( ERROR_MESSAGES.MISSING_COMPONENT_UID );
	}

	const found = componentsSelectors.getComponentByUid( componentUid );

	if ( ! found ) {
		throw new Error( ERROR_MESSAGES.COMPONENT_NOT_FOUND( componentUid ) );
	}

	const isPublished = 'id' in found;

	/** This block can be reused at version 4.2.0 with getComponentDocumentData function */
	let elements: Document[ 'elements' ] | undefined;

	if ( isPublished ) {
		const documentManager = getV1DocumentsManager();
		try {
			const document = await documentManager.request< Document >( ( found as { id: number } ).id );
			elements = document?.elements;
		} catch {
			elements = undefined;
		}
	}
	/** End of the block */

	return {
		status: 'ok' as const,
		component: {
			uid: found.uid,
			name: found.name,
			status: ( isPublished ? 'published' : 'unpublished' ) as 'published' | 'unpublished',
			id: isPublished ? ( found as { id: number } ).id : undefined,
			overridableProps: found.overridableProps,
			elements,
		},
	};
}

async function handleSave( params: z.infer< z.ZodObject< typeof InputSchema > > ) {
	const {
		groups = [],
		element_id: elementId,
		component_name: componentName,
		overridable_props: overridablePropsInput,
	} = params;

	if ( ! elementId ) {
		throw new Error( ERROR_MESSAGES.MISSING_ELEMENT_ID );
	}

	if ( ! componentName ) {
		throw new Error( ERROR_MESSAGES.MISSING_COMPONENT_NAME );
	}

	const validElementTypes = getValidElementTypes();
	const container = getContainer( elementId );

	if ( ! container ) {
		throw new Error( ERROR_MESSAGES.ELEMENT_NOT_FOUND );
	}

	const elType = container.model.get( 'elType' );

	if ( ! validElementTypes.includes( elType ) ) {
		throw new Error( ERROR_MESSAGES.ELEMENT_NOT_ONE_OF_TYPES( validElementTypes ) );
	}

	const element = container.model.toJSON( { remove: [ 'default' ] } ) as V1ElementData;

	if ( element?.isLocked ) {
		throw new Error( ERROR_MESSAGES.ELEMENT_IS_LOCKED );
	}

	const plan = await planComponent( element, componentName, overridablePropsInput, groups );

	await createUnpublishedComponent( {
		name: componentName,
		element: plan.element,
		eventData: null,
		uid: plan.uid,
		overridableProps: plan.overridableProps,
		executedBy: 'mcp_tool',
	} );

	if ( plan.overridableProps ) {
		Object.values( plan.overridableProps.props ).forEach( ( prop ) => {
			trackComponentEvent( {
				action: 'propertyExposed',
				// TODO: remove this in version 4.4.0
				source: 'mcp_tool',
				executedBy: 'mcp_tool',
				component_uid: plan.uid,
				property_id: prop.overrideKey,
				property_path: prop.propKey,
				property_name: prop.label,
				element_type: prop.widgetType ?? prop.elType,
			} );
		} );
	}

	return {
		status: 'ok' as const,
		message: `Component "${ componentName }" created successfully.`,
		component_uid: plan.uid,
	};
}

async function planComponent(
	element: V1ElementData,
	componentName: string,
	overridablePropsInput: OverridablePropsInput | undefined,
	groups: string[]
) {
	try {
		return await planComponentOnServer( element, componentName, overridablePropsInput, groups );
	} catch ( error: unknown ) {
		if ( isServerDryRunUnavailable( error ) ) {
			return buildAndValidateComponentLocally( element, componentName, overridablePropsInput, groups );
		}

		if ( error instanceof AxiosError ) {
			throw new Error( error.response?.data?.message || error.message );
		}

		throw error;
	}
}

async function planComponentOnServer(
	element: V1ElementData,
	componentName: string,
	overridablePropsInput: OverridablePropsInput | undefined,
	groups: string[]
) {
	const documentId = getCurrentDocument()?.id;

	if ( ! documentId ) {
		throw new Error( ERROR_MESSAGES.NO_OPEN_DOCUMENT );
	}

	await autosaveDocumentForServerPlan();

	const { data } = await httpService().post< HttpResponse< ComponentDryRunResponse > >( MCP_PROXY_URL, {
		tool: TOOL_NAME,
		input: {
			action: 'create',
			dry_run: true,
			title: componentName,
			source_post_id: documentId,
			element_id: element.id,
			overridable_props: overridablePropsInput ? toServerOverridableProps( overridablePropsInput ) : undefined,
		},
	} );

	const { uid, elements, settings } = data.data;
	const [ root ] = elements ?? [];

	if ( ! uid || ! root ) {
		throw new Error( 'Planned component is incomplete in the response' );
	}

	return {
		uid,
		element: { ...root, id: element.id },
		overridableProps: applyRequestedGroupOrder( settings?.overridable_props, groups ),
	};
}

async function autosaveDocumentForServerPlan() {
	await waitWhileDocumentSaving();

	try {
		await runCommand( 'document/save/auto' );
	} catch ( error: unknown ) {
		if ( error === DOCUMENT_NOT_EDITABLE ) {
			return;
		}

		if ( error === DOCUMENT_SAVE_IN_PROGRESS ) {
			await waitWhileDocumentSaving();

			try {
				await runCommand( 'document/save/auto' );
			} catch ( retryError: unknown ) {
				if ( retryError === DOCUMENT_NOT_EDITABLE || retryError === DOCUMENT_SAVE_IN_PROGRESS ) {
					return;
				}

				throw retryError;
			}

			return;
		}

		throw error;
	}
}

async function waitWhileDocumentSaving() {
	const deadline = Date.now() + AUTOSAVE_WAIT_MS;

	while ( getCurrentDocument()?.isSaving && Date.now() < deadline ) {
		await new Promise( ( resolve ) => setTimeout( resolve, AUTOSAVE_POLL_MS ) );
	}
}

function toServerOverridableProps( input: OverridablePropsInput ) {
	const usedKeys = new Set< string >();

	return Object.fromEntries(
		Object.entries( input.props ).map( ( [ key, { elementId, propKey, label, group } ] ) => [
			toServerOverrideKey( key, usedKeys ),
			{ target: elementId, prop_key: propKey, label, group },
		] )
	);
}

function toServerOverrideKey( rawKey: string, usedKeys: Set< string > ) {
	const slug = rawKey.toLowerCase().replace( /[^a-z0-9_-]/g, '' );
	const base = slug || generateUniqueId( 'prop' );
	let key = base;
	let suffix = 2;

	while ( usedKeys.has( key ) ) {
		key = `${ base }_${ suffix }`;
		suffix += 1;
	}

	usedKeys.add( key );

	return key;
}

function applyRequestedGroupOrder(
	overridableProps: OverridableProps | undefined,
	groups: string[]
): OverridableProps | undefined {
	if ( ! overridableProps ) {
		return overridableProps;
	}

	const requestedLabels = groups.includes( 'Default' ) ? [ ...groups ] : [ 'Default', ...groups ];
	const items = overridableProps.groups.items;
	const idByLabel = Object.fromEntries( Object.values( items ).map( ( group ) => [ group.label, group.id ] ) );
	const ordered: string[] = [];

	requestedLabels.forEach( ( label ) => {
		const groupId = idByLabel[ label ];

		if ( groupId && ! ordered.includes( groupId ) ) {
			ordered.push( groupId );
		}
	} );

	overridableProps.groups.order.forEach( ( groupId ) => {
		if ( ! ordered.includes( groupId ) ) {
			ordered.push( groupId );
		}
	} );

	return {
		...overridableProps,
		groups: {
			...overridableProps.groups,
			order: ordered,
		},
	};
}

function isServerDryRunUnavailable( error: unknown ): boolean {
	return error instanceof AxiosError && SERVER_DRY_RUN_UNAVAILABLE_CODES.includes( error.response?.data?.code ?? '' );
}

function getValidElementTypes(): string[] {
	const types = getWidgetsCache();

	if ( ! types ) {
		return [];
	}

	return Object.entries( types ).reduce( ( acc, [ type, value ] ) => {
		if ( ! value.atomic_props_schema || ! value.show_in_panel || value.elType === 'widget' ) {
			return acc;
		}

		acc.push( type );
		return acc;
	}, [] as string[] );
}

const generatePrompt = () => {
	const prompt = toolPrompts( 'manage-component' );

	prompt.description( `
Manage reusable components in the Elementor editor: retrieve a specific component or save an element as a new component.

# **CRITICAL - Before any operation, read the resources**
Always read all required resources before performing any action.

# Actions

## "get" - Get a specific component
Returns full details of a component including its overridable properties.
Required: component_uid

## "save" - Save an element as a new component
Creates a new reusable component from an existing element.
Required: element_id, component_name
Optional: overridable_props, groups

# IMPORTANT - Before saving a new component
**Always read [${ COMPONENTS_LIST_URI }] first** to see existing components and avoid creating duplicates.
Use "get" to inspect an existing component if you need to understand its structure.

# When NOT to use "save"
- Element is already a component (widgetType: 'e-component')
- Element is locked
- Element is not an atomic element (atomic_props_schema is not defined)
- Element elType is a 'widget'

# **REQUIRED RESOURCES (Must read before any operation)**
1. [${ COMPONENTS_LIST_URI }]
   **MANDATORY** - Live list of all existing components. Always read this first to check for duplicates.

2. [${ DOCUMENT_STRUCTURE_URI }]
   **MANDATORY** - Required to understand the document structure and identify child elements for overridable properties.

3. [${ WIDGET_SCHEMA_URI }]
   **MANDATORY** - Required to understand which properties are available for each widget type.

# Instructions for "save" - MUST FOLLOW IN ORDER
## Step 1: Check existing components
1. Read the [${ COMPONENTS_LIST_URI }] resource to see all existing components
2. If a suitable component already exists, consider using it instead

## Step 2: Identify the Target Element
1. Read the [${ DOCUMENT_STRUCTURE_URI }] resource
2. Locate the element by its element_id
3. Verify the element type is valid, not locked, and not already a component

## Step 3: Define Overridable Properties
Skip ONLY if the user explicitly requests no customizable properties.

1. **Identify Child Elements** via [${ DOCUMENT_STRUCTURE_URI }]
2. **Find Available Properties** via [${ WIDGET_SCHEMA_URI }] → atomic_props_schema
   - Use only top-level props (e.g., "text", "url", "tag", "size")
3. **Build the overridable_props object** with unique, user-friendly labels

## Step 4: Execute "save"
Call with element_id, component_name, and optionally overridable_props and groups.

# CONSTRAINTS
- NEVER try to override properties of the parent element itself — ONLY child elements
- NEVER use invalid propKeys — always verify against atomic_props_schema in [${ WIDGET_SCHEMA_URI }]
- Element IDs must exist within the target element's children
- The element being saved must not be inside another component
` );

	prompt.parameter(
		'action',
		`**MANDATORY** The operation to perform:
- "get": Returns details of a specific component. Requires component_uid.
- "save": Creates a new component from an element. Requires element_id and component_name.`
	);

	prompt.parameter(
		'component_uid',
		`**Required for "get"** The unique identifier of the component to retrieve.
Read the [${ COMPONENTS_LIST_URI }] resource first to discover available component UIDs.`
	);

	prompt.parameter(
		'element_id',
		`**Required for "save"** The unique identifier of the element to save as a component.
Use the [${ DOCUMENT_STRUCTURE_URI }] resource to find available element IDs.`
	);

	prompt.parameter(
		'component_name',
		`**Required for "save"** A descriptive name for the new component.
Should be unique and clearly describe the component's purpose (e.g., "Hero Section", "Feature Card").`
	);

	prompt.parameter(
		'overridable_props',
		`**Optional for "save"** Configuration for which child element properties can be customized in component instances.

Structure:
\`\`\`json
{
  "props": {
    "<unique-key>": {
      "elementId": "<child-element-id>",
      "propKey": "<property-key>",
      "label": "<user-friendly-name>"
    }
  }
}
\`\`\`

To populate this correctly:
1. Use [${ DOCUMENT_STRUCTURE_URI }] to find child element IDs and their widgetType
2. Use [${ WIDGET_SCHEMA_URI }] to find the atomic_props_schema for each child element's widgetType
3. Only include properties you want to be customizable in component instances
4. Provide a unique, user-friendly label for each property`
	);

	prompt.example( `
Get a specific component:
\`\`\`json
{ "action": "get", "component_uid": "component-abc123" }
\`\`\`

Save without overridable properties:
\`\`\`json
{ "action": "save", "element_id": "abc123", "component_name": "Hero Section" }
\`\`\`

Save with overridable properties:
\`\`\`json
{
  "action": "save",
  "element_id": "abc123",
  "component_name": "Feature Card",
  "overridable_props": {
    "props": {
      "heading-text": {
        "elementId": "heading-123",
        "propKey": "text",
        "label": "Card Title",
        "group": "Content"
      },
      "button-link": {
        "elementId": "button-456",
        "propKey": "url",
        "label": "Button Link",
        "group": "Settings"
      }
    }
  }
}
\`\`\`
` );

	prompt.instruction(
		`After successful "save", the component will be available in the components library and can be inserted into any page or template.`
	);

	prompt.instruction(
		`When overridable properties are defined, component instances will show customization controls for those specific properties in the editing panel.`
	);

	return prompt.prompt();
};

export const initManageComponentTool = ( reg: MCPRegistryEntry ) => {
	const { addTool } = reg;

	addTool( {
		name: 'manage-component',
		schema: InputSchema,
		outputSchema: OutputSchema,
		description: generatePrompt(),
		requiredResources: [
			{ uri: COMPONENTS_LIST_URI, description: 'List of all components' },
			{ uri: DOCUMENT_STRUCTURE_URI, description: 'Document structure' },
			{ uri: WIDGET_SCHEMA_URI, description: 'Widget schema' },
		],
		handler: handleManageComponent,
	} );
};
