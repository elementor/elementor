import { clearV3AngieControls, getV3AngieControl } from '../../registry';
import { initV3PlaceholderControls } from '../init-placeholders';

jest.mock( '@elementor/editor-elements', () => ( {
	getElementLabel: jest.fn( () => 'Image' ),
} ) );

describe( 'initV3PlaceholderControls', () => {
	afterEach( () => {
		clearV3AngieControls();
	} );

	it( 'registers media and excerpt placeholder controls', () => {
		initV3PlaceholderControls();
		expect( getV3AngieControl( 'media' ) ).toBeDefined();
		expect( getV3AngieControl( 'excerpt' ) ).toBeDefined();
	} );

	it( 'builds a site logo prompt that references kit identity tools and upload-media', () => {
		// Arrange
		initV3PlaceholderControls();
		const mediaControl = getV3AngieControl( 'media' );

		// Act
		const prompt = mediaControl?.buildPrompt( {
			type: 'media',
			controlType: 'media',
			getControlValue: () => ( {} ),
			context: {
				controlName: 'site_logo',
				elementId: 'kit',
			},
		} );

		// Assert
		expect( prompt?.prompt ).toBe( 'Create my site logo.\n\nI want: ' );
		expect( prompt?.agentContext?.instructions ).toContain( 'v3-kit-site-identity' );
		expect( prompt?.agentContext?.instructions ).toContain( 'upload-media' );
		expect( prompt?.agentContext?.instructions ).toContain( 'image agent' );
	} );

	it( 'builds a generic media prompt that references v3-media-control and upload-media', () => {
		// Arrange
		initV3PlaceholderControls();
		const mediaControl = getV3AngieControl( 'media' );

		// Act
		const prompt = mediaControl?.buildPrompt( {
			type: 'media',
			controlType: 'media',
			getControlValue: () => ( {} ),
			context: {
				controlName: 'image',
				elementId: 'el-1',
			},
		} );

		// Assert
		expect( prompt?.prompt ).toBe( 'Create or replace the image in this Image.\n\nI want: ' );
		expect( JSON.stringify( prompt ) ).not.toContain( 'v3-kit-site-identity' );
		expect( prompt?.agentContext ).toMatchObject( { elementId: 'el-1', controlName: 'image' } );
		expect( prompt?.agentContext?.instructions ).toContain( 'v3-media-control' );
		expect( prompt?.agentContext?.instructions ).toContain( 'upload-media' );
	} );

	it( 'builds a featured image prompt that does not point at an element', () => {
		// Arrange
		initV3PlaceholderControls();
		const mediaControl = getV3AngieControl( 'media' );

		// Act
		const prompt = mediaControl?.buildPrompt( {
			type: 'media',
			controlType: 'media',
			getControlValue: () => ( {} ),
			context: {
				controlName: 'post_featured_image',
				elementId: 'el-1',
			},
		} );

		// Assert
		expect( prompt?.prompt ).toBe( 'Create a featured image for this page.\n\nI want: ' );
		expect( prompt?.agentContext ).toMatchObject( { entryPoint: 'classic-featured-image' } );
		expect( prompt?.agentContext ).not.toHaveProperty( 'elementId' );
		expect( prompt?.agentContext?.instructions ).toContain( "wait for the user's approval before importing it" );
		expect( prompt?.agentContext?.instructions ).toContain( 'upload-media' );
		expect( prompt?.agentContext?.instructions ).toContain( 'v3-page-settings' );
	} );

	it.each( [
		{
			scenario: 'an existing excerpt',
			value: 'Short summary',
			expected: 'Improve the excerpt for this page.',
		},
		{ scenario: 'an empty excerpt', value: '  ', expected: 'Write an excerpt for this page based on its content.' },
	] )( 'builds the excerpt prompt for $scenario', ( { value, expected } ) => {
		// Arrange
		initV3PlaceholderControls();
		const excerptControl = getV3AngieControl( 'excerpt' );

		// Act
		const prompt = excerptControl?.buildPrompt( {
			type: 'excerpt',
			controlType: 'excerpt',
			getControlValue: () => value,
			context: {
				controlName: 'post_excerpt',
				elementId: 'el-2',
			},
		} );

		// Assert
		expect( prompt?.prompt ).toBe( expected );
		expect( prompt?.agentContext ).toMatchObject( { elementId: 'el-2', controlName: 'post_excerpt' } );
		expect( prompt?.agentContext?.instructions ).toContain( 'v3-page-settings' );
	} );
} );
