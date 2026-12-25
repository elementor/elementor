const MODAL_CLASS = 'elementor-guided-tour-modal';
const ESCAPE_KEY = 'Escape';

const createElement = ( tagName, className, text = '' ) => {
	const element = document.createElement( tagName );
	element.className = `${ MODAL_CLASS }__${ className }`;
	element.textContent = text;

	return element;
};

export const showCompletionModal = ( { completion, closeLabel, onClose, onCta } ) => {
	const backdrop = document.createElement( 'div' );
	const dialog = createElement( 'div', 'dialog' );
	const title = createElement( 'h2', 'title', completion.title );
	const closeButton = createElement( 'button', 'close', '\u00D7' );
	const cta = createElement( 'button', 'cta', completion.cta_label );

	backdrop.className = MODAL_CLASS;
	dialog.setAttribute( 'role', 'dialog' );
	dialog.setAttribute( 'aria-modal', 'true' );
	title.id = `${ MODAL_CLASS }-title`;
	dialog.setAttribute( 'aria-labelledby', title.id );
	closeButton.type = 'button';
	closeButton.setAttribute( 'aria-label', closeLabel );
	cta.type = 'button';

	if ( completion.image ) {
		const image = createElement( 'img', 'image' );
		image.src = completion.image;
		image.alt = '';
		dialog.append( image );
	}

	dialog.append( closeButton, title, createElement( 'p', 'description', completion.description ), cta );
	backdrop.append( dialog );

	const close = ( callback ) => {
		document.removeEventListener( 'keydown', handleKeydown );
		backdrop.remove();
		callback();
	};

	function handleKeydown( event ) {
		if ( ESCAPE_KEY === event.key ) {
			close( onClose );
		}
	}

	closeButton.addEventListener( 'click', () => close( onClose ) );
	cta.addEventListener( 'click', () => close( onCta ) );
	document.addEventListener( 'keydown', handleKeydown );
	document.body.append( backdrop );
	cta.focus();
};
