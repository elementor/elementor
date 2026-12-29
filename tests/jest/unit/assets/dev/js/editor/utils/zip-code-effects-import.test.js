import {
	CODE_EFFECTS_ASK,
	CODE_EFFECTS_IMPORT,
	CODE_EFFECTS_SKIP,
	requestZipImportOptions,
	showCodeEffectsImportDialog,
} from 'elementor-editor-utils/zip-code-effects-import';

describe( 'zip code effects import', () => {
	let buttons;
	let dialog;
	let settings;

	beforeEach( () => {
		buttons = {};
		dialog = {
			addButton: jest.fn( ( { name, callback } ) => {
				buttons[ name ] = callback;
			} ),
			hide: jest.fn(),
			show: jest.fn(),
		};

		global.__ = ( text ) => text;
		global.elementorCommon = {
			dialogsManager: {
				createWidget: jest.fn( ( type, widgetSettings ) => {
					settings = widgetSettings;

					return dialog;
				} ),
			},
			ajax: { addRequest: jest.fn() },
		};
	} );

	describe( 'requestZipImportOptions', () => {
		it( 'should ask the server and resolve with the import options', async () => {
			// Arrange.
			const importOptions = { has_code_effects: true };

			elementorCommon.ajax.addRequest.mockImplementation( ( action, { success } ) => success( { import_options: importOptions } ) );

			// Act.
			const result = await requestZipImportOptions( { fileName: 'a.zip' } );

			// Assert.
			expect( result ).toBe( importOptions );
			expect( elementorCommon.ajax.addRequest ).toHaveBeenCalledWith( 'import_template', expect.objectContaining( {
				data: { fileName: 'a.zip', code_effects: CODE_EFFECTS_ASK },
			} ) );
		} );

		it( 'should resolve with null when the request fails', async () => {
			// Arrange.
			elementorCommon.ajax.addRequest.mockImplementation( ( action, { error } ) => error( {} ) );

			// Act.
			const result = await requestZipImportOptions( {} );

			// Assert.
			expect( result ).toBeNull();
		} );
	} );

	describe( 'showCodeEffectsImportDialog', () => {
		it( 'should keep a confirmed choice even when the dialog hides itself afterwards', async () => {
			// Arrange.
			dialog.hide.mockImplementation( () => settings.onHide() );
			const promise = showCodeEffectsImportDialog( { canAuthor: false } );

			// Act.
			settings.onConfirm();

			// Assert.
			await expect( promise ).resolves.toBe( CODE_EFFECTS_SKIP );
		} );

		it( 'should not hide the dialog before the choice is recorded', () => {
			// Act.
			showCodeEffectsImportDialog( { canAuthor: true } );

			// Assert.
			expect( settings.hide.onButtonClick ).toBe( false );
		} );

		it( 'should use the confirm widget so the admin styles apply', () => {
			// Act.
			showCodeEffectsImportDialog( { canAuthor: true } );

			// Assert.
			expect( elementorCommon.dialogsManager.createWidget ).toHaveBeenCalledWith( 'confirm', expect.any( Object ) );
		} );

		it( 'should resolve with import when the user chooses to import with code', async () => {
			// Arrange.
			const promise = showCodeEffectsImportDialog( { canAuthor: true } );

			// Act.
			settings.onConfirm();

			// Assert.
			await expect( promise ).resolves.toBe( CODE_EFFECTS_IMPORT );
		} );

		it( 'should resolve with skip when the user chooses to import without code', async () => {
			// Arrange.
			const promise = showCodeEffectsImportDialog( { canAuthor: true } );

			// Act.
			buttons.skip();

			// Assert.
			await expect( promise ).resolves.toBe( CODE_EFFECTS_SKIP );
		} );

		it( 'should reject when the user cancels', async () => {
			// Arrange.
			const promise = showCodeEffectsImportDialog( { canAuthor: true } );

			// Act.
			settings.onCancel();

			// Assert.
			await expect( promise ).rejects.toBeUndefined();
		} );

		it( 'should only offer importing without code to users who cannot author it', async () => {
			// Arrange.
			const promise = showCodeEffectsImportDialog( { canAuthor: false } );

			// Act.
			settings.onConfirm();

			// Assert.
			expect( buttons.skip ).toBeUndefined();
			await expect( promise ).resolves.toBe( CODE_EFFECTS_SKIP );
		} );
	} );
} );
