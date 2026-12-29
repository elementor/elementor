export const CODE_EFFECTS_ASK = 'ask';
export const CODE_EFFECTS_IMPORT = 'import';
export const CODE_EFFECTS_SKIP = 'skip';

const IMPORT_ACTION = 'import_template';

export function requestZipImportOptions( data ) {
	return new Promise( ( resolve ) => {
		elementorCommon.ajax.addRequest( IMPORT_ACTION, {
			data: { ...data, code_effects: CODE_EFFECTS_ASK },
			success: ( response ) => resolve( response?.import_options ?? null ),
			error: () => resolve( null ),
		} );
	} );
}

export function showCodeEffectsImportDialog( { canAuthor } ) {
	return new Promise( ( resolve, reject ) => {
		let settled = false;

		const settle = ( callback, value ) => {
			if ( settled ) {
				return;
			}

			settled = true;
			callback( value );
		};

		const message = canAuthor
			? __( 'Some interactions in this file run custom code. Import them only if you trust where the file came from.', 'elementor' )
			: __( 'Some interactions in this file run custom code. Your account cannot add custom code, so they can only be imported without it.', 'elementor' );

		const dialog = elementorCommon.dialogsManager.createWidget( 'confirm', {
			id: 'elementor-code-effects-import-dialog',
			headerMessage: __( 'This file includes custom code', 'elementor' ),
			message,
			strings: {
				confirm: canAuthor ? __( 'Import with code', 'elementor' ) : __( 'Import without code', 'elementor' ),
				cancel: __( 'Cancel', 'elementor' ),
			},
			defaultOption: 'cancel',
			onConfirm: () => settle( resolve, canAuthor ? CODE_EFFECTS_IMPORT : CODE_EFFECTS_SKIP ),
			onCancel: () => settle( reject ),
			onHide: () => settle( reject ),
		} );

		if ( canAuthor ) {
			dialog.addButton( {
				name: 'skip',
				text: __( 'Import without code', 'elementor' ),
				callback: () => {
					settle( resolve, CODE_EFFECTS_SKIP );
					dialog.hide();
				},
			} );
		}

		dialog.show();
	} );
}
