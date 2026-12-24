const createElementMock = () => {
	const attrs = {};
	const classes = new Set();

	const element = {
		addClass: jest.fn( ( classNames ) => {
			if ( classNames ) {
				String( classNames ).split( /\s+/ ).filter( Boolean ).forEach( ( name ) => classes.add( name ) );
			}
			return element;
		} ),
		attr: jest.fn( ( key, value ) => {
			if ( 'object' === typeof key ) {
				Object.assign( attrs, key );
				return element;
			}
			if ( undefined === value ) {
				return attrs[ key ];
			}
			attrs[ key ] = value;
			return element;
		} ),
		append: jest.fn( () => element ),
		prepend: jest.fn( () => element ),
		html: jest.fn( () => element ),
		on: jest.fn( () => element ),
		off: jest.fn( () => element ),
		remove: jest.fn( () => element ),
		width: jest.fn( () => element ),
		height: jest.fn( () => element ),
		attrs,
		classes,
	};

	return element;
};

const createJQueryMock = () => {
	const $ = jest.fn( ( selector ) => {
		if ( selector && selector.attr && selector.addClass ) {
			return selector;
		}
		return createElementMock();
	} );

	$.extend = function( ...args ) {
		let deep = false;
		let index = 0;

		if ( 'boolean' === typeof args[ 0 ] ) {
			deep = args[ 0 ];
			index = 1;
		}

		const target = args[ index ] || {};

		for ( let i = index + 1; i < args.length; i++ ) {
			const source = args[ i ];
			if ( ! source ) {
				continue;
			}

			Object.keys( source ).forEach( ( key ) => {
				const value = source[ key ];
				if ( deep && value && 'object' === typeof value && ! Array.isArray( value ) ) {
					target[ key ] = $.extend( true, target[ key ] && 'object' === typeof target[ key ] ? target[ key ] : {}, value );
				} else if ( undefined !== value ) {
					target[ key ] = value;
				}
			} );
		}

		return target;
	};

	$.each = ( collection, callback ) => {
		if ( Array.isArray( collection ) ) {
			collection.forEach( ( item, idx ) => callback.call( item, idx, item ) );
		} else if ( collection && 'object' === typeof collection ) {
			Object.keys( collection ).forEach( ( key ) => callback.call( collection[ key ], key, collection[ key ] ) );
		}
	};

	$.isPlainObject = ( obj ) => Boolean( obj ) && 'object' === typeof obj && ! Array.isArray( obj );

	return $;
};

describe.each( [
	[ 'dialog.js', '../../../../../../assets/lib/dialog/dialog.js' ],
	[ 'dialog.min.js', '../../../../../../assets/lib/dialog/dialog.min.js' ],
] )( 'DialogsManager ARIA attributes (%s)', ( _, modulePath ) => {
	let DialogsManager;

	beforeAll( () => {
		global.jQuery = createJQueryMock();
		DialogsManager = require( modulePath ).DialogsManager;
	} );

	afterAll( () => {
		delete global.jQuery;
	} );

	test.each( [ 'lightbox', 'confirm', 'alert' ] )(
		'should set role="dialog" and aria-modal="true" on %s widget',
		( widgetType ) => {
			// Arrange
			const manager = new DialogsManager.Instance();

			// Act
			const widget = manager.createWidget( widgetType, { id: `test-${ widgetType }` } );
			const $widget = widget.getElements( 'widget' );

			// Assert
			expect( $widget.attr( 'role' ) ).toBe( 'dialog' );
			expect( $widget.attr( 'aria-modal' ) ).toBe( true );
			expect( $widget.attr( 'tabindex' ) ).toBe( 0 );
		},
	);

	test.each( [ 'simple', 'buttons' ] )(
		'should set role="document" without aria-modal on non-modal %s widget',
		( widgetType ) => {
			// Arrange
			const manager = new DialogsManager.Instance();

			// Act
			const widget = manager.createWidget( widgetType, { id: `test-${ widgetType }` } );
			const $widget = widget.getElements( 'widget' );

			// Assert
			expect( $widget.attr( 'role' ) ).toBe( 'document' );
			expect( $widget.attr( 'aria-modal' ) ).toBeUndefined();
			expect( $widget.attr( 'tabindex' ) ).toBe( 0 );
		},
	);

	test( 'should apply custom aria settings when provided', () => {
		// Arrange
		const manager = new DialogsManager.Instance();

		// Act
		const widget = manager.createWidget( 'lightbox', {
			id: 'custom-aria-dialog',
			aria: {
				role: 'alertdialog',
				modal: true,
				label: 'Delete Confirmation',
				labelledby: 'confirm-heading',
			},
		} );
		const $widget = widget.getElements( 'widget' );

		// Assert
		expect( $widget.attr( 'role' ) ).toBe( 'alertdialog' );
		expect( $widget.attr( 'aria-modal' ) ).toBe( true );
		expect( $widget.attr( 'aria-label' ) ).toBe( 'Delete Confirmation' );
		expect( $widget.attr( 'aria-labelledby' ) ).toBe( 'confirm-heading' );
	} );

	test( 'should name the dialog from the header text when no aria label is set', () => {
		// Arrange
		const manager = new DialogsManager.Instance();

		// Act
		const widget = manager.createWidget( 'confirm', {
			id: 'confirm-delete',
			headerMessage: '<strong>Delete this item?</strong>',
		} );
		const $widget = widget.getElements( 'widget' );
		const $header = widget.getElements( 'header' );

		// Assert
		expect( $header.attr( 'id' ) ).toBe( 'confirm-delete-heading' );
		expect( $widget.attr( 'aria-labelledby' ) ).toBe( 'confirm-delete-heading' );
		expect( $widget.attr( 'aria-label' ) ).toBeUndefined();
	} );

	test( 'should keep a custom aria label instead of the header id', () => {
		// Arrange
		const manager = new DialogsManager.Instance();

		// Act
		const widget = manager.createWidget( 'alert', {
			id: 'alert-saved',
			headerMessage: 'Saved',
			aria: {
				label: 'Notice',
			},
		} );
		const $widget = widget.getElements( 'widget' );

		// Assert
		expect( $widget.attr( 'aria-label' ) ).toBe( 'Notice' );
		expect( $widget.attr( 'aria-labelledby' ) ).toBeUndefined();
	} );

	test( 'should not point aria-labelledby at an empty header', () => {
		// Arrange
		const manager = new DialogsManager.Instance();

		// Act
		const widget = manager.createWidget( 'lightbox', {
			id: 'empty-header',
			headerMessage: '<span>   </span>',
		} );
		const $widget = widget.getElements( 'widget' );

		// Assert
		expect( $widget.attr( 'aria-labelledby' ) ).toBeUndefined();
		expect( widget.getElements( 'header' ).attr( 'id' ) ).toBeUndefined();
	} );
} );
