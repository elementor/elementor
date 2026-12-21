import { getWidgetsCache } from '@elementor/editor-elements';
import { httpService } from '@elementor/http-client';

jest.mock( '@elementor/editor-elements', () => ( {
	getWidgetsCache: jest.fn(),
} ) );

jest.mock( '@elementor/http-client', () => ( {
	httpService: jest.fn(),
} ) );

jest.mock( '@elementor/editor-mcp', () => {
	class MockResourceTemplate {
		callbacks: { list?: () => Promise< { resources: unknown[] } > };
		constructor( _uriTemplate: string, callbacks: { list?: () => Promise< { resources: unknown[] } > } ) {
			this.callbacks = callbacks;
		}
	}
	return { ResourceTemplate: MockResourceTemplate };
} );

import { initWidgetsSchemaResource, WIDGET_SCHEMA_URI } from '../widgets-schema-resource';

const mockedHttpService = httpService as jest.MockedFunction< typeof httpService >;

type ResourceTemplateHandler = (
	uri: URL,
	variables: Record< string, string >
) => Promise< { contents: { text: string }[] } >;
type ResourceTemplateLike = { callbacks: { list?: () => Promise< { resources: unknown[] } > } };

const captureHandlers = () => {
	const resource = jest.fn();
	initWidgetsSchemaResource( { resource } as never );
	const call = resource.mock.calls[ 0 ];
	const template = call[ 1 ] as ResourceTemplateLike;
	return {
		list: template.callbacks.list as () => Promise< { resources: unknown[] } >,
		readHandler: call[ 3 ] as ResourceTemplateHandler,
	};
};

describe( 'widgets-schema-resource', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		jest.mocked( getWidgetsCache ).mockReturnValue( {} as never );
	} );

	it( 'lists widget types fetched from the server via list-widget-schemas with summary=true', async () => {
		// Arrange
		const post = jest.fn().mockResolvedValue( {
			data: {
				data: {
					widgets: [
						{ type: 'e-heading', description: 'A heading widget' },
						{ type: 'e-button', description: 'A button widget' },
					],
				},
			},
		} );
		mockedHttpService.mockReturnValue( { post } as never );
		const { list } = captureHandlers();

		// Act
		const result = await list();

		// Assert
		expect( post ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', {
			tool: 'list-widget-schemas',
			input: { summary: true },
		} );
		expect( result.resources ).toEqual( [
			{ uri: 'elementor://widgets/schema/e-heading', name: 'Widget schema for e-heading' },
			{ uri: 'elementor://widgets/schema/e-button', name: 'Widget schema for e-button' },
		] );
	} );

	it( 'reads a single widget schema via the get-widget-schemas tool', async () => {
		// Arrange
		const post = jest.fn().mockResolvedValue( {
			data: {
				data: {
					schemas: { 'e-heading': { type: 'object', properties: { text: { mocked: true } } } },
					errors: {},
				},
			},
		} );
		mockedHttpService.mockReturnValue( { post } as never );
		const { readHandler } = captureHandlers();
		const uri = new URL( 'elementor://widgets/schema/e-heading' );

		// Act
		const result = await readHandler( uri, { widgetType: 'e-heading' } );

		// Assert
		expect( post ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', {
			tool: 'get-widget-schemas',
			input: { widget_type: [ 'e-heading' ] },
		} );
		expect( JSON.parse( result.contents[ 0 ].text ) ).toEqual( {
			type: 'object',
			properties: { text: { mocked: true } },
		} );
	} );

	it( 'throws the tool error when the widget type has no schema', async () => {
		// Arrange
		const post = jest.fn().mockResolvedValue( {
			data: {
				data: {
					schemas: {},
					errors: {
						'e-missing': { code: 'elementor_not_found', message: 'Unknown widget type: e-missing.' },
					},
				},
			},
		} );
		mockedHttpService.mockReturnValue( { post } as never );
		const { readHandler } = captureHandlers();
		const uri = new URL( 'elementor://widgets/schema/e-missing' );

		// Act & Assert
		await expect( readHandler( uri, { widgetType: 'e-missing' } ) ).rejects.toThrow(
			'Unknown widget type: e-missing.'
		);
	} );

	it( 'falls back to the V3 controls schema when the proxy has no schema', async () => {
		// Arrange
		const post = jest.fn().mockResolvedValue( {
			data: {
				data: {
					schemas: {},
					errors: {
						heading: { code: 'elementor_not_found', message: 'No V4 schema for heading.' },
					},
				},
			},
		} );
		mockedHttpService.mockReturnValue( { post } as never );
		jest.mocked( getWidgetsCache ).mockReturnValue( {
			heading: {
				controls: {
					title: { type: 'text', label: 'Title' },
					section_style: { type: 'section' },
					title_tablet: { type: 'text', responsive: true },
				},
			},
		} as never );
		const { readHandler } = captureHandlers();
		const uri = new URL( 'elementor://widgets/schema/heading' );

		// Act
		const result = await readHandler( uri, { widgetType: 'heading' } );

		// Assert
		const schema = JSON.parse( result.contents[ 0 ].text );
		expect( schema.version ).toBe( 'v3' );
		expect( schema.properties.title ).toMatchObject( { type: 'text', responsive: true } );
		expect( schema.properties.section_style ).toBeUndefined();
		expect( schema.properties.title_tablet ).toBeUndefined();
	} );

	it( 'does not fall back to V3 schema for atomic widgets when the proxy returns no schema', async () => {
		// Arrange
		const post = jest.fn().mockResolvedValue( {
			data: {
				data: {
					schemas: {},
					errors: {
						'e-heading': { code: 'elementor_not_found', message: 'Schema missing for e-heading.' },
					},
				},
			},
		} );
		mockedHttpService.mockReturnValue( { post } as never );
		jest.mocked( getWidgetsCache ).mockReturnValue( {
			'e-heading': {
				atomic_props_schema: { title: { kind: 'plain' } },
				controls: { title: { type: 'text', label: 'Title' } },
			},
		} as never );
		const { readHandler } = captureHandlers();
		const uri = new URL( 'elementor://widgets/schema/e-heading' );

		// Act & Assert
		await expect( readHandler( uri, { widgetType: 'e-heading' } ) ).rejects.toThrow(
			'Schema missing for e-heading.'
		);
	} );

	it( 'propagates proxy network errors without falling back to V3 schema', async () => {
		// Arrange
		const post = jest.fn().mockRejectedValue( new Error( 'Request failed with status 500' ) );
		mockedHttpService.mockReturnValue( { post } as never );
		jest.mocked( getWidgetsCache ).mockReturnValue( {
			heading: {
				controls: { title: { type: 'text', label: 'Title' } },
			},
		} as never );
		const { readHandler } = captureHandlers();
		const uri = new URL( 'elementor://widgets/schema/heading' );

		// Act & Assert
		await expect( readHandler( uri, { widgetType: 'heading' } ) ).rejects.toThrow(
			'Request failed with status 500'
		);
	} );

	it( 'throws when no widget type variable is provided', async () => {
		// Arrange
		const { readHandler } = captureHandlers();
		const uri = new URL( WIDGET_SCHEMA_URI.replace( '{widgetType}', '' ) );

		// Act & Assert
		await expect( readHandler( uri, {} ) ).rejects.toThrow( 'No widget type provided.' );
	} );
} );
