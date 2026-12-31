import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { httpService } from '@elementor/http-client';

import { CODE_EFFECTS_GUIDE_URI, initCodeEffectsGuideResource } from '../code-effects-guide-resource';

jest.mock( '@elementor/http-client', () => ( {
	httpService: jest.fn(),
} ) );

jest.mock( '@elementor/editor-mcp', () => ( {
	ResourceTemplate: class {
		constructor( public uriTemplate: string ) {}
	},
} ) );

const mockedHttpService = httpService as jest.MockedFunction< typeof httpService >;

type Handler = (
	uri: URL,
	variables: Record< string, string >
) => Promise< { contents: Array< { uri: string; mimeType: string; text: string } > } >;

const registerResources = () => {
	const resource = jest.fn();

	initCodeEffectsGuideResource( { resource } as unknown as MCPRegistryEntry );

	const [ indexCall, sectionCall ] = resource.mock.calls;

	return {
		index: { uri: indexCall[ 1 ], handler: indexCall[ 3 ] as Handler },
		section: { template: sectionCall[ 1 ].uriTemplate, handler: sectionCall[ 3 ] as Handler },
	};
};

describe( 'code effects guide resources', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'registers the guide index and a template for its sections', () => {
		mockedHttpService.mockReturnValue( { get: jest.fn() } as never );

		const { index, section } = registerResources();

		expect( index.uri ).toBe( CODE_EFFECTS_GUIDE_URI );
		expect( section.template ).toBe( 'elementor://interactions/code-effects/{+section}' );
	} );

	it( 'serves the guide index from the site', async () => {
		const get = jest.fn().mockResolvedValue( { data: { data: '# Code effects guide' } } );
		mockedHttpService.mockReturnValue( { get } as never );

		const { index } = registerResources();
		const result = await index.handler( new URL( CODE_EFFECTS_GUIDE_URI ), {} );

		expect( get ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', { params: { uri: CODE_EFFECTS_GUIDE_URI } } );
		expect( result.contents[ 0 ] ).toEqual( {
			uri: CODE_EFFECTS_GUIDE_URI,
			mimeType: 'text/markdown',
			text: '# Code effects guide',
		} );
	} );

	it( 'serves a nested section by its full URI', async () => {
		const get = jest.fn().mockResolvedValue( { data: { data: 'Reveal when entering' } } );
		mockedHttpService.mockReturnValue( { get } as never );

		const { section } = registerResources();
		const uri = 'elementor://interactions/code-effects/patterns/scroll';
		const result = await section.handler( new URL( uri ), { section: 'patterns/scroll' } );

		expect( get ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', { params: { uri } } );
		expect( result.contents[ 0 ].text ).toBe( 'Reveal when entering' );
	} );

	it( 'says the guide is unavailable when the site has no such resource', async () => {
		const get = jest.fn().mockRejectedValue( new Error( 'not found' ) );
		mockedHttpService.mockReturnValue( { get } as never );

		const { index } = registerResources();
		const result = await index.handler( new URL( CODE_EFFECTS_GUIDE_URI ), {} );

		expect( result.contents[ 0 ].text ).toContain( 'not available on this site' );
	} );
} );
