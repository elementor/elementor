import { ANGIE_PROMPTS } from '../prompts';

const ELEMENT_ID = 'abc123';
const SELECTED_ELEMENT_ID = 'selected-1';

describe( 'ANGIE_PROMPTS', () => {
	it( 'builds the text prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.text( ELEMENT_ID );

		// Assert
		expect( prompt ).toBe( `Edit the text in element ${ ELEMENT_ID }.\n\nI want to: ` );
	} );

	it( 'builds the image prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.image( ELEMENT_ID );

		// Assert
		expect( prompt ).toBe( `Create or change the image in element ${ ELEMENT_ID }.\n\nI want to: ` );
	} );

	it( 'builds the named image prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.namedImage( ELEMENT_ID, 'logo' );

		// Assert
		expect( prompt ).toBe( `Create or change image "logo" in element ${ ELEMENT_ID }.\n\nI want to: ` );
	} );

	it( 'sanitizes quotes and newlines in the named image bind', () => {
		// Act
		const prompt = ANGIE_PROMPTS.namedImage( ELEMENT_ID, 'my "logo"\nalt' );

		// Assert
		expect( prompt ).toBe( `Create or change image "my 'logo' alt" in element ${ ELEMENT_ID }.\n\nI want to: ` );
	} );

	it( 'builds the background image prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.backgroundImage( ELEMENT_ID );

		// Assert
		expect( prompt ).toBe( `Create or change the background image in element ${ ELEMENT_ID }.\n\nI want to: ` );
	} );

	describe( 'controlHeader', () => {
		it.each( [
			{
				source: 'text',
				params: {
					elementId: ELEMENT_ID,
					controlType: 'inline-editing',
					bind: 'title',
					path: [ 'title' ],
				},
				prompt: `Edit the text in element ${ ELEMENT_ID }.\n\nI want to: `,
			},
			{
				source: 'image',
				params: {
					elementId: ELEMENT_ID,
					controlType: 'image',
					bind: 'image',
					path: [ 'image' ],
				},
				prompt: `Create or change the image in element ${ ELEMENT_ID }.\n\nI want to: `,
			},
			{
				source: 'named image',
				params: {
					elementId: ELEMENT_ID,
					controlType: 'image',
					bind: 'logo',
					path: [ 'logo' ],
				},
				prompt: `Create or change image "logo" in element ${ ELEMENT_ID }.\n\nI want to: `,
			},
			{
				source: 'background image',
				params: {
					elementId: SELECTED_ELEMENT_ID,
					controlType: 'image',
					bind: 'image',
					path: [ 'background', 'background-overlay', '0', 'image' ],
				},
				prompt: `Create or change the background image in element ${ SELECTED_ELEMENT_ID }.\n\nI want to: `,
			},
		] )( 'returns the $source prompt', ( { params, prompt } ) => {
			// Act
			const result = ANGIE_PROMPTS.controlHeader( params );

			// Assert
			expect( result ).toBe( prompt );
		} );

		it( 'returns null for a control type without a prompt', () => {
			// Act
			const result = ANGIE_PROMPTS.controlHeader( {
				elementId: ELEMENT_ID,
				controlType: 'link',
				bind: 'link',
				path: [ 'link' ],
			} );

			// Assert
			expect( result ).toBeNull();
		} );
	} );

	it( 'builds the custom CSS prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.customCss( { elementId: 'el-css' } );

		// Assert
		expect( prompt ).toBe( 'Edit the custom CSS for element el-css.\n\nI want to: ' );
	} );

	it( 'builds the style tab prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.styleTab( { elementId: 'el-styles' } );

		// Assert
		expect( prompt ).toBe( 'Edit the styles of element el-styles.\n\nI want to: ' );
	} );

	it( 'builds the class selector prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.classSelector( 'element-1', 'My Class' );

		// Assert
		expect( prompt ).toBe( 'Edit class "My Class" on element element-1.\n\nI want to: ' );
	} );

	it( 'sanitizes quotes and newlines in the class label', () => {
		// Act
		const prompt = ANGIE_PROMPTS.classSelector( 'element-1', 'Say "hi"\nthere' );

		// Assert
		expect( prompt ).toBe( `Edit class "Say 'hi' there" on element element-1.\n\nI want to: ` );
	} );

	it( 'builds the class manager prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.classManager();

		// Assert
		expect( prompt ).toBe( 'Edit global classes in the design system.\n\nI want to: ' );
	} );

	it( 'builds the default styles manager prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.defaultStylesManager();

		// Assert
		expect( prompt ).toBe( 'Edit default styles in the design system.\n\nI want to: ' );
	} );

	it( 'builds the interactions prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.interactions( { elementId: 'element-88' } );

		// Assert
		expect( prompt ).toBe( 'Edit interactions on element element-88.\n\nI want to: ' );
	} );

	describe( 'variableForm', () => {
		it.each( [
			{
				scenario: 'creation without a label',
				props: { variableType: 'color' },
				prompt: 'Create a color variable.\n\nI want to: ',
			},
			{
				scenario: 'creation with a typed label',
				props: { variableType: 'color', label: 'Brand' },
				prompt: 'Create a color variable named "Brand".\n\nI want to: ',
			},
			{
				scenario: 'edit with a label',
				props: { variableType: 'color', variableId: 'var-1', label: 'Primary' },
				prompt: 'Edit color variable "Primary".\n\nI want to: ',
			},
		] )( 'builds the $scenario prompt', ( { props, prompt } ) => {
			// Act
			const result = ANGIE_PROMPTS.variableForm( props );

			// Assert
			expect( result ).toBe( prompt );
		} );
	} );

	it( 'builds the site content active document prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.siteContentActiveDocument( {
			postId: 42,
			postType: 'page',
			title: 'Menu',
		} );

		// Assert
		expect( prompt ).toBe( 'Edit page "Menu" (document ID 42).\n\nI want to: ' );
	} );

	it( 'sanitizes quotes and newlines in the site content active document title', () => {
		const prompt = ANGIE_PROMPTS.siteContentActiveDocument( {
			postId: 7,
			postType: 'page',
			title: 'Say "hello"\nworld',
		} );

		expect( prompt ).toBe( `Edit page "Say 'hello' world" (document ID 7).\n\nI want to: ` );
	} );

	it( 'builds the variables manager prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.variablesManager();

		// Assert
		expect( prompt ).toBe( 'Edit design system variables.\n\nI want to: ' );
	} );

	it( 'builds the component instance prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.componentInstance( { componentId: 'comp-1', elementId: 'el-9' } );

		// Assert
		expect( prompt ).toBe( 'Edit component comp-1, instance el-9.\n\nI want to: ' );
	} );

	it( 'builds the components tab prompt', () => {
		// Act
		const prompt = ANGIE_PROMPTS.componentsTab();

		// Assert
		expect( prompt ).toBe( 'Work with my components.\n\nI want to: ' );
	} );
} );
