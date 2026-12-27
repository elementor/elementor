import {
	canAuthorCode,
	confirmPastingCode,
	embedCodeInSystemClipboard,
	hasCodeEffects,
} from 'elementor-editor-utils/code-effects-clipboard';

const interactionsWithCode = ( codeProp ) => ( {
	items: [ { value: { animation: { value: { code_effect: { value: { options: { value: [ { value: { code: codeProp } } ] } } } } } } } ],
} );

describe( 'code effects clipboard', () => {
	let writeText;
	let ajaxResponse;

	beforeEach( () => {
		writeText = jest.fn( () => Promise.resolve() );
		Object.defineProperty( global.navigator, 'clipboard', { value: { writeText }, configurable: true } );

		global.window.ElementorInteractionsConfig = { canAuthorCode: true };
		global.elementorCommon = {
			ajax: {
				addRequest: jest.fn( ( action, { success, error } ) => ( ajaxResponse ? success( ajaxResponse ) : error() ) ),
			},
			dialogsManager: { createWidget: jest.fn() },
		};
		global.__ = ( text ) => text;
	} );

	afterEach( () => {
		delete global.window.ElementorInteractionsConfig;
		delete global.elementorCommon;
		delete global.__;
	} );

	describe( 'hasCodeEffects', () => {
		it( 'detects inline code and code references, including serialized interactions', () => {
			// Arrange
			const inline = [ { interactions: interactionsWithCode( { $$type: 'code', value: 'x' } ) } ];
			const ref = [ { interactions: interactionsWithCode( { $$type: 'code-ref', value: 'abc' } ) } ];
			const serialized = [ { interactions: JSON.stringify( interactionsWithCode( { $$type: 'code', value: 'x' } ) ) } ];

			// Act & Assert
			expect( hasCodeEffects( inline ) ).toBe( true );
			expect( hasCodeEffects( ref ) ).toBe( true );
			expect( hasCodeEffects( serialized ) ).toBe( true );
		} );

		it( 'ignores elements without code', () => {
			// Arrange
			const elements = [ { settings: { title: 'code' }, interactions: { items: [] } } ];

			// Act & Assert
			expect( hasCodeEffects( elements ) ).toBe( false );
		} );
	} );

	describe( 'embedCodeInSystemClipboard', () => {
		const storageData = { type: 'elementor', siteurl: 'site', elements: [ { id: '1', interactions: interactionsWithCode( { $$type: 'code-ref', value: 'abc' } ) } ] };

		it( 'writes the code to the system clipboard for users who can author', async () => {
			// Arrange
			ajaxResponse = [ { id: '1', interactions: interactionsWithCode( { $$type: 'code', value: 'x' } ) } ];

			// Act
			await embedCodeInSystemClipboard( storageData );

			// Assert
			expect( JSON.parse( writeText.mock.calls[ 0 ][ 0 ] ).elements ).toEqual( ajaxResponse );
		} );

		it( 'does nothing for users who cannot author', async () => {
			// Arrange
			window.ElementorInteractionsConfig.canAuthorCode = false;

			// Act
			await embedCodeInSystemClipboard( storageData );

			// Assert
			expect( canAuthorCode() ).toBe( false );
			expect( elementorCommon.ajax.addRequest ).not.toHaveBeenCalled();
			expect( writeText ).not.toHaveBeenCalled();
		} );

		it( 'keeps the clipboard as is when fetching the code fails', async () => {
			// Arrange
			ajaxResponse = null;

			// Act
			await embedCodeInSystemClipboard( storageData );

			// Assert
			expect( writeText ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'confirmPastingCode', () => {
		it.each( [ [ 'onConfirm', true ], [ 'onCancel', false ] ] )( 'resolves from %s', async ( callback, expected ) => {
			// Arrange
			elementorCommon.dialogsManager.createWidget.mockImplementation( ( type, options ) => ( {
				show: () => options[ callback ](),
			} ) );

			// Act
			const result = await confirmPastingCode();

			// Assert
			expect( result ).toBe( expected );
		} );
	} );
} );
