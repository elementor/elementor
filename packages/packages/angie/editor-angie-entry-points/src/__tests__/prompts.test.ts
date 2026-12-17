import { getElementLabel } from '@elementor/editor-elements';

import { ANGIE_PROMPTS } from '../prompts';

jest.mock( '@elementor/editor-elements', () => ( {
	getElementLabel: jest.fn(),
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

	it.each( [
		[ 'text', () => ANGIE_PROMPTS.text( ELEMENT_ID ), 'Read the current text first.' ],
		[
			'custom CSS',
			() => ANGIE_PROMPTS.customCss( { elementId: ELEMENT_ID } ),
			'Read the current custom CSS first.',
		],
		[ 'styles', () => ANGIE_PROMPTS.styleTab( { elementId: ELEMENT_ID } ), 'Read the current styles first.' ],
		[ 'class', () => ANGIE_PROMPTS.classSelector( ELEMENT_ID, 'hero' ), 'Read the current class styles first.' ],
	] )( 'tells the agent to read the current %s before changing it, and not to guess', ( _, build, readLine ) => {
		// Act
		const { agentContext } = build();

		// Assert
		expect( agentContext?.instructions ).toContain( readLine );
		expect( agentContext?.instructions ).toContain( 'ask the user what it is instead of guessing' );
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
} );
