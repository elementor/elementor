import { registerBySelector } from '@elementor/frontend-handlers';

const MS_IN_SECOND = 1000;
const LABEL_SELECTOR = '.e-w-elementor_copy-button__label';

const copyWithClipboardApi = ( text ) => navigator.clipboard.writeText( text ).then( () => true, () => false );

// `navigator.clipboard` exists only in secure contexts, so plain http sites need the selection based copy.
const copyWithSelection = ( text ) => {
	const textarea = document.createElement( 'textarea' );

	textarea.value = text;
	textarea.setAttribute( 'readonly', '' );
	textarea.style.position = 'fixed';
	textarea.style.opacity = '0';
	document.body.appendChild( textarea );
	textarea.select();

	const isCopied = document.execCommand( 'copy' );

	textarea.remove();

	return Promise.resolve( isCopied );
};

const copyText = ( text ) => ( navigator.clipboard ? copyWithClipboardApi( text ) : copyWithSelection( text ) );

registerBySelector( {
	id: 'e-copy-button-handler',
	selector: '[data-e-handler="elementor/copy-button"]',
	callback: ( { element, signal, settings } ) => {
		const label = element.querySelector( LABEL_SELECTOR );
		const originalLabel = label?.textContent ?? '';
		let restoreTimeout = null;

		const showCopiedLabel = () => {
			if ( ! label || ! settings.copied_label ) {
				return;
			}

			clearTimeout( restoreTimeout );
			label.textContent = settings.copied_label;

			restoreTimeout = setTimeout( () => {
				label.textContent = originalLabel;
			}, ( settings.feedback_duration ?? 0 ) * MS_IN_SECOND );
		};

		element.addEventListener(
			'click',
			() => {
				if ( ! settings.text ) {
					return;
				}

				copyText( settings.text ).then( ( isCopied ) => {
					if ( isCopied ) {
						showCopiedLabel();
					}
				} );
			},
			{ signal },
		);

		return () => {
			clearTimeout( restoreTimeout );

			if ( label ) {
				label.textContent = originalLabel;
			}
		};
	},
} );
