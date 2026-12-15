import { type Page } from '@playwright/test';
import { captureNextElementCreation } from '../../../../../assets/elements-utils';
import { timeouts } from '../../../../../config/timeouts';
import EditorPage from '../../../../../pages/editor-page';

type ComponentData = { id: number; name: string; uid: string; isArchived: boolean };

export type OverridablePropEntry = {
	overrideKey: string;
	label: string;
	elementId: string;
	propKey: string;
	elType: string;
	widgetType: string;
	originValue: unknown;
	groupId: string;
};

type ComponentPayload = {
	status: 'publish';
	items: Array< {
		uid: string;
		title: string;
		elements: object[];
		settings: {
			overridable_props: {
				props: Record< string, OverridablePropEntry >;
				groups: {
					items: Record< string, { id: string; label: string; props: string[] } >;
					order: string[];
				};
			};
		};
	} >;
};

const REST_ROUTE = '/elementor/v1/components';

const getRestHeaders = () => ( { 'X-WP-Nonce': process.env.WP_REST_NONCE ?? '' } );

export const getComponentByName = async ( page: Page, name: string ): Promise< ComponentData | null > => {
	const response = await page.context().request.get( '/index.php', {
		params: { rest_route: REST_ROUTE },
		headers: getRestHeaders(),
	} );

	if ( ! response.ok() ) {
		const error = await response.json().catch( () => ( {} ) );
		throw new Error( `Component lookup failed: ${ JSON.stringify( error ) }` );
	}

	const json = await response.json() as { data: ComponentData[] };
	return json.data.find( ( c ) => c.name === name ) ?? null;
};

export const createComponentViaApi = async ( page: Page, payload: ComponentPayload ): Promise< number > => {
	const response = await page.context().request.post( '/index.php', {
		params: { rest_route: REST_ROUTE },
		headers: getRestHeaders(),
		data: payload,
	} );

	if ( ! response.ok() ) {
		const error = await response.json().catch( () => ( {} ) );
		throw new Error( `Component creation failed: ${ JSON.stringify( error ) }` );
	}

	const json = await response.json() as { data: Record< string, number > };
	const id = Object.values( json.data )[ 0 ];
	if ( ! id ) {
		throw new Error( 'Component creation returned no ID' );
	}
	return id;
};

const BASIC_FLEXBOX_ID = 'e2ebasicflex';
const BASIC_HEADING_ID = 'e2ebasichead';
const BASIC_PROP_ID = 'e2epropbasic';
const BASIC_GROUP_ID = 'e2egroupbasic';
const HEADING_TITLE_TEXT = 'Hello World';

type HeadingTitleProp =
	| { $$type: 'escaped-html'; value: string }
	| {
		$$type: 'html-v3';
		value: {
			content: { $$type: 'string'; value: string };
			children: [];
		};
	};

export const createHeadingTitleProp = ( text: string = HEADING_TITLE_TEXT ): HeadingTitleProp => {
	return { $$type: 'escaped-html', value: text };
};

export const createBasicComponent = async ( page: Page, name: string ): Promise< number > => {
	const headingTitle = createHeadingTitleProp();

	return createComponentViaApi( page, {
		status: 'publish',
		items: [ {
			uid: `e2e-basic-${ Date.now() }`,
			title: name,
			elements: [ {
				id: BASIC_FLEXBOX_ID,
				elType: 'e-flexbox',
				settings: {},
				elements: [ {
					id: BASIC_HEADING_ID,
					elType: 'widget',
					widgetType: 'e-heading',
					settings: {
						title: headingTitle,
					},
					elements: [],
				} ],
			} ],
			settings: {
				overridable_props: {
					props: {
						[ BASIC_PROP_ID ]: {
							overrideKey: BASIC_PROP_ID,
							label: 'Title',
							elementId: BASIC_HEADING_ID,
							propKey: 'title',
							elType: 'widget',
							widgetType: 'e-heading',
							originValue: headingTitle,
							groupId: BASIC_GROUP_ID,
						},
					},
					groups: {
						items: {
							[ BASIC_GROUP_ID ]: {
								id: BASIC_GROUP_ID,
								label: 'Content',
								props: [ BASIC_PROP_ID ],
							},
						},
						order: [ BASIC_GROUP_ID ],
					},
				},
			},
		} ],
	} );
};

export type InstanceOverride = { overrideKey: string; value: unknown };

export const addComponentInstanceToCanvas = async (
	page: Page,
	editor: EditorPage,
	componentId: number,
	overrides: InstanceOverride[] = [],
): Promise< string > => {
	const instanceIdPromise = captureNextElementCreation( page, 'e-component' );

	await page.evaluate( ( { id, overrideValues } ) => {
		type EWindow = {
			$e: { run: ( cmd: string, args: object ) => unknown };
			elementor: { getContainer: ( id: string ) => unknown };
			Backbone: { Model: new ( attrs?: object ) => object };
		};
		const win = window as unknown as EWindow;

		const docContainer = win.elementor.getContainer( 'document' );
		const flexboxContainer = win.$e.run( 'document/elements/create', {
			model: { elType: 'e-flexbox' },
			container: docContainer,
		} );

		win.$e.run( 'document/elements/import', {
			model: new win.Backbone.Model( { title: 'Component' } ),
			data: {
				content: [ {
					id: 'e2ecomp' + Math.random().toString( 36 ).substring( 2, 10 ),
					elType: 'widget',
					widgetType: 'e-component',
					settings: {
						component_instance: {
							$$type: 'component-instance',
							value: {
								component_id: { $$type: 'number', value: id },
								overrides: {
									$$type: 'overrides',
									value: overrideValues.map( ( override ) => ( {
										$$type: 'override',
										value: {
											override_key: override.overrideKey,
											override_value: override.value,
											schema_source: { type: 'component', id },
										},
									} ) ),
								},
							},
						},
					},
					elements: [],
				} ],
			},
			container: flexboxContainer,
		} );
	}, { id: componentId, overrideValues: overrides } );

	return instanceIdPromise;
};

export const addBasicInstanceToCanvas = async (
	page: Page,
	editor: EditorPage,
	componentId: number,
): Promise< string > => {
	const instanceId = await addComponentInstanceToCanvas( page, editor, componentId );

	await editor.getFrame()
		.locator( `[data-id="${ instanceId }"] [data-widget_type="e-heading.default"]` )
		.waitFor( { timeout: timeouts.longAction } );

	return instanceId;
};

