import { omitPropsByMeta } from './omit-props-by-meta';

const CODE_EFFECT_PATTERN = /\\?"\$\$type\\?":\\?"code(-ref)?\\?"/;
const CODE_REF_PATTERN = /\\?"\$\$type\\?":\\?"code-ref\\?"/;

export const hasCodeEffects = ( elements ) => CODE_EFFECT_PATTERN.test( JSON.stringify( elements ) );

const hasCodeRefs = ( elements ) => CODE_REF_PATTERN.test( JSON.stringify( elements ) );

export const canAuthorCode = () => !! window.ElementorInteractionsConfig?.canAuthorCode;

const inlineCodeEffects = ( elements ) => new Promise( ( resolve, reject ) => elementorCommon.ajax.addRequest( 'inline_code_effects', {
	data: { elements: JSON.stringify( elements ) },
	success: resolve,
	error: reject,
} ) );

export const embedCodeInSystemClipboard = async ( storageData ) => {
	if ( ! canAuthorCode() || ! hasCodeRefs( storageData.elements ) ) {
		return;
	}

	try {
		const elements = await inlineCodeEffects( storageData.elements );

		await navigator.clipboard.writeText( JSON.stringify( {
			...storageData,
			elements: elements.map( omitPropsByMeta ),
		} ) );
	} catch ( e ) {
		// The clipboard keeps the copy without code; pasting it elsewhere leaves the code out.
	}
};

export const confirmPastingCode = () => new Promise( ( resolve ) => {
	elementorCommon.dialogsManager.createWidget( 'confirm', {
		id: 'e-paste-code-effects-confirm',
		headerMessage: __( 'This element contains custom code', 'elementor' ),
		message: __( 'The copied element has interactions that run custom code. Only add the code if you trust where it came from.', 'elementor' ),
		position: {
			my: 'center center',
			at: 'center center',
		},
		strings: {
			confirm: __( 'Add code', 'elementor' ),
			cancel: __( 'Paste without code', 'elementor' ),
		},
		onConfirm: () => resolve( true ),
		onCancel: () => resolve( false ),
	} ).show();
} );
