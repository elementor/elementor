import { getElementLabel } from '@elementor/editor-elements';
import { formatAngiePromptAsText } from '@elementor/editor-mcp';

import { ANGIE_PROMPTS } from '../prompts';

jest.mock( '@elementor/editor-elements', () => ( {
	getElementLabel: jest.fn(),
} ) );

jest.mock( '@elementor/editor-mcp', () => ( {
	...jest.requireActual( '@elementor/editor-mcp' ),
} ) );

const ELEMENT_ID = 'abc123';
const USER_REQUEST = '\n\nI want to: ';

describe( 'ANGIE_PROMPTS', () => {
	beforeEach( () => {
		jest.mocked( getElementLabel ).mockReturnValue( 'Heading' );
	} );

	it( 'names the element by its type and keeps the ID in the hidden context', () => {
		// Act
		const { prompt, agentContext } = ANGIE_PROMPTS.text( ELEMENT_ID );

		// Assert
		expect( prompt ).toBe( `Edit the text in this Heading.${ USER_REQUEST }` );
		expect( prompt ).not.toContain( ELEMENT_ID );
		expect( agentContext ).toEqual( {
			entryPoint: 'atomic-text',
			editor: 'atomic',
			elementId: ELEMENT_ID,
			instructions: expect.stringContaining( 'Change only the text of this element.' ),
		} );
	} );

	it( 'tells the agent to report how many component instances an edit from the Components panel affected', () => {
		// Act
		const { prompt, agentContext } = ANGIE_PROMPTS.componentsTab();

		// Assert
		expect( prompt ).toBe( 'Help me with my components.\n\nI want to: ' );
		expect( agentContext?.instructions ).toContain( 'tell the user how many instances and pages it affected' );
	} );

	it( 'tells the agent to read the current text first, and to ask instead of guessing when it is empty', () => {
		// Act
		const { agentContext } = ANGIE_PROMPTS.text( ELEMENT_ID );

		// Assert
		expect( agentContext?.instructions ).toContain( 'Read the current text first.' );
		expect( agentContext?.instructions ).toContain( 'ask the user what it is instead of guessing' );
	} );

	it.each( [
		[ 'custom CSS', () => ANGIE_PROMPTS.customCss( { elementId: ELEMENT_ID } ) ],
		[ 'styles', () => ANGIE_PROMPTS.styleTab( { elementId: ELEMENT_ID } ) ],
		[ 'class styles', () => ANGIE_PROMPTS.classSelector( ELEMENT_ID, 'hero' ) ],
		[ 'interactions', () => ANGIE_PROMPTS.interactions( { elementId: ELEMENT_ID } ) ],
		[ 'default style', () => ANGIE_PROMPTS.defaultStylesManager( 'h1' ) ],
	] )( 'tells the agent to read the current %s and keep it, without stopping to ask', ( what, build ) => {
		// Act
		const { agentContext } = build();

		// Assert
		expect( agentContext?.instructions ).toContain( `Read the current ${ what } first and keep what's there.` );
		expect( agentContext?.instructions ).not.toContain( 'ask the user what it is' );
	} );

	it( 'names the selected tag in the default styles prompt', () => {
		// Act
		const { prompt, agentContext } = ANGIE_PROMPTS.defaultStylesManager( 'h1' );

		// Assert
		expect( prompt ).toBe( 'Help me with the h1 default style.\n\nI want to: ' );
		expect( agentContext ).toMatchObject( { entryPoint: 'atomic-default-styles', tag: 'h1' } );
	} );

	it( 'falls back to all default styles when no tag is given', () => {
		// Act
		const { prompt } = ANGIE_PROMPTS.defaultStylesManager();

		// Assert
		expect( prompt ).toBe( 'Help me with my default styles.\n\nI want to: ' );
	} );

	it.each( [
		[ 'image', () => ANGIE_PROMPTS.image( ELEMENT_ID ) ],
		[ 'background image', () => ANGIE_PROMPTS.backgroundImage( ELEMENT_ID ) ],
		[ 'named image', () => ANGIE_PROMPTS.namedImage( ELEMENT_ID, 'icon' ) ],
	] )( 'tells the agent to wait for approval before importing the %s', ( _, build ) => {
		// Act
		const { agentContext } = build();

		// Assert
		expect( agentContext?.instructions ).toContain( "wait for the user's approval before importing it" );
	} );

	it( 'falls back to "this element" when the element type has no label', () => {
		// Arrange
		jest.mocked( getElementLabel ).mockImplementation( () => {
			throw new Error( 'No label' );
		} );

		// Act
		const { prompt } = ANGIE_PROMPTS.image( ELEMENT_ID );

		// Assert
		expect( prompt ).toBe( `Create or change the image in this element.${ USER_REQUEST }` );
	} );

	it.each( [
		[ 'image', () => ANGIE_PROMPTS.image( ELEMENT_ID ), 'Create or change the image in this Heading.' ],
		[
			'background image',
			() => ANGIE_PROMPTS.backgroundImage( ELEMENT_ID ),
			'Create or change the background image of this Heading.',
		],
		[
			'custom CSS',
			() => ANGIE_PROMPTS.customCss( { elementId: ELEMENT_ID } ),
			'Edit the custom CSS of this Heading.',
		],
		[ 'style tab', () => ANGIE_PROMPTS.styleTab( { elementId: ELEMENT_ID } ), 'Edit the styles of this Heading.' ],
		[
			'interactions',
			() => ANGIE_PROMPTS.interactions( { elementId: ELEMENT_ID } ),
			'Add or edit interactions on this Heading.',
		],
	] )( 'builds the %s prompt without IDs', ( _, build, scope ) => {
		// Act
		const { prompt, agentContext } = build();

		// Assert
		expect( prompt ).toBe( `${ scope }${ USER_REQUEST }` );
		expect( agentContext ).toMatchObject( { editor: 'atomic', elementId: ELEMENT_ID } );
	} );

	it( 'builds the named image prompt with a readable property name', () => {
		// Act
		const { prompt, agentContext } = ANGIE_PROMPTS.namedImage( ELEMENT_ID, 'hover_image' );

		// Assert
		expect( prompt ).toBe( `Create or change the hover image in this Heading.${ USER_REQUEST }` );
		expect( agentContext ).toMatchObject( { imageProp: 'hover_image', elementId: ELEMENT_ID } );
	} );

	it( 'adds "image" to a named image property that does not end with it', () => {
		// Act
		const { prompt } = ANGIE_PROMPTS.namedImage( ELEMENT_ID, 'logo' );

		// Assert
		expect( prompt ).toBe( `Create or change the logo image in this Heading.${ USER_REQUEST }` );
	} );

	it( 'sanitizes quotes and newlines in the class label', () => {
		// Act
		const { prompt, agentContext } = ANGIE_PROMPTS.classSelector( ELEMENT_ID, 'my "hero"\nclass' );

		// Assert
		expect( prompt ).toBe( `Edit the "my 'hero' class" class on this Heading.${ USER_REQUEST }` );
		expect( agentContext ).toMatchObject( {
			classLabel: "my 'hero' class",
			instructions: expect.stringContaining( 'Make the change without asking first, then tell the user' ),
		} );
	} );

	describe( 'controlHeader', () => {
		it.each( [
			[ 'text', { controlType: 'inline-editing', bind: 'title', path: [ 'title' ] }, 'atomic-text' ],
			[ 'image', { controlType: 'image', bind: 'image', path: [ 'image' ] }, 'atomic-image' ],
			[
				'background image',
				{ controlType: 'image', bind: 'image', path: [ 'background', 'image' ] },
				'atomic-background-image',
			],
		] )( 'returns the %s prompt', ( _, params, entryPoint ) => {
			// Act
			const result = ANGIE_PROMPTS.controlHeader( { elementId: ELEMENT_ID, ...params } );

			// Assert
			expect( result?.agentContext?.entryPoint ).toBe( entryPoint );
		} );

		it( 'returns null for other controls', () => {
			// Act
			const result = ANGIE_PROMPTS.controlHeader( {
				elementId: ELEMENT_ID,
				controlType: 'select',
				bind: 'tag',
				path: [ 'tag' ],
			} );

			// Assert
			expect( result ).toBeNull();
		} );
	} );

	it.each( [
		[ 'class manager', () => ANGIE_PROMPTS.classManager(), 'Help me with my global classes.' ],
		[ 'default styles', () => ANGIE_PROMPTS.defaultStylesManager(), 'Help me with my default styles.' ],
		[ 'variables manager', () => ANGIE_PROMPTS.variablesManager(), 'Help me with my design system variables.' ],
		[ 'components tab', () => ANGIE_PROMPTS.componentsTab(), 'Help me with my components.' ],
	] )( 'builds the %s prompt', ( _, build, scope ) => {
		// Act
		const { prompt, agentContext } = build();

		// Assert
		expect( prompt ).toBe( `${ scope }${ USER_REQUEST }` );
		expect( agentContext?.instructions ).toEqual( expect.any( String ) );
	} );

	it( 'keeps the component and instance IDs out of the visible prompt', () => {
		// Act
		const { prompt, agentContext } = ANGIE_PROMPTS.componentInstance( {
			componentId: 42,
			elementId: ELEMENT_ID,
		} as never );

		// Assert
		expect( prompt ).toBe( `Edit this component.${ USER_REQUEST }` );
		expect( agentContext ).toMatchObject( { componentId: 42, instanceElementId: ELEMENT_ID } );
	} );

	describe( 'variableForm', () => {
		it.each( [
			[ 'creation without a label', {}, 'Create a color variable.' ],
			[ 'creation with a typed label', { label: 'Brand' }, 'Create a color variable named "Brand".' ],
			[ 'edit with a label', { label: 'Brand', variableId: 'e-gv-1' }, 'Edit the color variable "Brand".' ],
		] )( 'builds the %s prompt', ( _, params, scope ) => {
			// Act
			const { prompt } = ANGIE_PROMPTS.variableForm( { variableType: 'color', ...params } as never );

			// Assert
			expect( prompt ).toBe( `${ scope }${ USER_REQUEST }` );
		} );
	} );

	it( 'builds the site content prompt with the document ID only in the hidden context', () => {
		// Act
		const { prompt, agentContext } = ANGIE_PROMPTS.siteContentActiveDocument( {
			postId: 12,
			postType: 'page',
			title: 'About "us"\nteam',
		} );

		// Assert
		expect( prompt ).toBe( `Edit the page "About 'us' team".${ USER_REQUEST }` );
		expect( agentContext ).toMatchObject( { postId: 12, postType: 'page' } );
	} );

	describe( 'active breakpoint', () => {
		const ORIGINAL_ELEMENTOR = ( window as unknown as { elementor?: unknown } ).elementor;

		const givenActiveBreakpoint = ( mode: string | null ) => {
			Object.assign( window, {
				elementor: { channels: { deviceMode: { request: () => mode } } },
			} );
		};

		afterEach( () => {
			Object.assign( window, { elementor: ORIGINAL_ELEMENTOR } );
		} );

		it.each( [
			[ 'style tab', () => ANGIE_PROMPTS.styleTab( { elementId: ELEMENT_ID } ) ],
			[ 'custom CSS', () => ANGIE_PROMPTS.customCss( { elementId: ELEMENT_ID } ) ],
			[ 'background image', () => ANGIE_PROMPTS.backgroundImage( ELEMENT_ID ) ],
		] )( 'adds the active breakpoint to the hidden context of the %s prompt', ( _, build ) => {
			// Arrange
			givenActiveBreakpoint( 'tablet' );

			// Act
			const { agentContext } = build();

			// Assert
			expect( agentContext ).toMatchObject( { activeBreakpoint: 'tablet' } );
			expect( agentContext?.instructions ).toContain( 'tablet' );
			expect( agentContext?.instructions ).toContain( 'breakpoint' );
			expect( agentContext?.instructions ).toContain( 'configure-element' );
		} );

		it( 'adds the active breakpoint with @media guidance to the class selector prompt', () => {
			// Arrange
			givenActiveBreakpoint( 'tablet' );

			// Act
			const { agentContext } = ANGIE_PROMPTS.classSelector( ELEMENT_ID, 'hero' );

			// Assert
			expect( agentContext ).toMatchObject( { activeBreakpoint: 'tablet' } );
			expect( agentContext?.instructions ).toContain( '@media(--tablet)' );
			expect( agentContext?.instructions ).not.toContain( 'configure-element' );
		} );

		it( 'omits the breakpoint when desktop is active', () => {
			// Arrange
			givenActiveBreakpoint( 'desktop' );

			// Act
			const { agentContext } = ANGIE_PROMPTS.styleTab( { elementId: ELEMENT_ID } );

			// Assert
			expect( agentContext ).not.toHaveProperty( 'activeBreakpoint' );
			expect( agentContext?.instructions ).not.toContain( 'configure-element' );
		} );

		it( 'keeps the visible prompt unchanged when a breakpoint is active', () => {
			// Arrange
			givenActiveBreakpoint( 'tablet' );

			// Act
			const { prompt } = ANGIE_PROMPTS.styleTab( { elementId: ELEMENT_ID } );

			// Assert
			expect( prompt ).toBe( `Edit the styles of this Heading.${ USER_REQUEST }` );
		} );

		it( 'omits the breakpoint from the style tab prompt when none is known', () => {
			// Arrange
			givenActiveBreakpoint( null );

			// Act
			const { agentContext } = ANGIE_PROMPTS.styleTab( { elementId: ELEMENT_ID } );

			// Assert
			expect( agentContext ).not.toHaveProperty( 'activeBreakpoint' );
			expect( agentContext?.instructions ).not.toContain( 'configure-element' );
		} );

		it( 'includes the active breakpoint in the plain text form of the prompt', () => {
			// Arrange
			givenActiveBreakpoint( 'mobile' );

			// Act
			const text = formatAngiePromptAsText( ANGIE_PROMPTS.styleTab( { elementId: ELEMENT_ID } ) );

			// Assert
			expect( text ).toContain( 'activeBreakpoint: mobile' );
		} );
	} );
} );
