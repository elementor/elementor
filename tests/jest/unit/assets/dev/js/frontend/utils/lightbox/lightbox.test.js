jest.mock( '@elementor/e-icons', () => ( {
	chevronLeft: { element: '<svg />' },
	chevronRight: { element: '<svg />' },
	close: { element: '<svg />' },
	downloadBold: { element: '<svg />' },
	facebook: { element: '<svg />' },
	frameExpand: { element: '<svg />' },
	frameMinimize: { element: '<svg />' },
	loading: { element: '<svg />' },
	pinterest: { element: '<svg />' },
	shareArrow: { element: '<svg />' },
	xTwitter: { element: '<svg />' },
	zoomInBold: { element: '<svg />' },
	zoomOutBold: { element: '<svg />' },
} ), { virtual: true } );

global.elementorModules.ViewModule = global.elementorModules.Module;
global.elementorFrontend = {
	config: {
		experimentalFeatures: {},
		i18n: {
			lightbox: 'Lightbox',
		},
	},
};

const Lightbox = require( 'elementor-frontend/utils/lightbox/lightbox' );

const createWidgetMock = () => {
	const attrs = {};

	return {
		attr( name, value ) {
			if ( 'object' === typeof name && null !== name ) {
				Object.assign( attrs, name );
				return this;
			}
			if ( undefined === value ) {
				return attrs[ name ];
			}
			attrs[ name ] = value;
			return this;
		},
		removeAttr( name ) {
			delete attrs[ name ];
			return this;
		},
		trigger: jest.fn(),
		attrs,
	};
};

describe( 'Lightbox dialog accessibility', () => {
	let widget;
	let modal;
	let lightbox;

	beforeEach( () => {
		widget = createWidgetMock();
		modal = {
			getElements: jest.fn( () => widget ),
			setID: jest.fn(),
			show: jest.fn( function() {
				this.onShow();
			} ),
		};
		global.DialogsManager = {
			getWidgetType: () => ( {
				prototype: {
					onShow() {},
				},
			} ),
		};
		global.jQuery = {
			extend: ( target, ...sources ) => Object.assign( target, ...sources ),
		};
		global.elementorFrontend = {
			config: {
				i18n: {
					lightbox: 'Lightbox',
				},
			},
		};

		lightbox = new Lightbox();
		const storedSettings = lightbox.getDefaultSettings();
		lightbox.getSettings = ( key ) => {
			if ( ! key ) {
				return storedSettings;
			}

			return key.split( '.' ).reduce( ( value, part ) => value?.[ part ], storedSettings );
		};
		lightbox.setSettings = ( key, value ) => {
			storedSettings[ key ] = value;
		};
		lightbox.getModal = () => modal;
		lightbox.setEntranceAnimation = () => {};
		lightbox.setSlideshowContent = () => {};
		lightbox.setVideoContent = () => {};
		lightbox.setHTMLContent = () => {};
		lightbox.elements = {};
	} );

	afterEach( () => {
		delete global.DialogsManager;
		delete global.jQuery;
		delete global.elementorFrontend;
	} );

	it( 'should name the dialog from the slide title and move focus into it on open', () => {
		// Arrange
		widget.attr( 'aria-labelledby', 'stale-header' );

		// Act
		lightbox.showModal( {
			type: 'image',
			url: 'https://example.com/cat.jpg',
			title: ' Cat photo ',
		} );

		// Assert
		expect( widget.attr( 'aria-label' ) ).toBe( 'Cat photo' );
		expect( widget.attr( 'aria-labelledby' ) ).toBeUndefined();
		expect( widget.trigger ).toHaveBeenCalledWith( 'focus' );
	} );

	it( 'should name a slideshow from the initial slide title', () => {
		// Arrange
		const slideshow = {
			slides: [
				{ title: 'First photo' },
				{ title: 'Second photo' },
			],
			swiper: {
				initialSlide: 1,
			},
		};

		// Act
		lightbox.showModal( {
			type: 'slideshow',
			slideshow,
		} );

		// Assert
		expect( widget.attr( 'aria-label' ) ).toBe( 'Second photo' );
	} );

	it( 'should use the Lightbox name when the initial slide has no title', () => {
		// Arrange
		const slideshow = {
			slides: [
				{ title: 'First photo' },
				{ title: '' },
			],
			swiper: {
				initialSlide: 1,
			},
		};

		// Act
		lightbox.showModal( {
			type: 'slideshow',
			slideshow,
		} );

		// Assert
		expect( widget.attr( 'aria-label' ) ).toBe( 'Lightbox' );
	} );

	it( 'should use the translated Lightbox name when the slide has no title', () => {
		// Arrange
		lightbox.getSlide = () => ( {
			find: () => ( {
				attr: () => '',
			} ),
			attr: () => '',
		} );
		lightbox.getSettings = ( key ) => {
			const settings = {
				classes: {
					slideshow: {
						title: 'elementor-slideshow__title',
						description: 'elementor-slideshow__description',
					},
				},
			};

			return key ? settings[ key ] : settings;
		};
		const title = { text: jest.fn() };
		const description = { text: jest.fn() };
		lightbox.elements.$footer = {
			find: ( selector ) => selector.includes( 'title' ) ? title : description,
		};

		// Act
		lightbox.updateFooterText();

		// Assert
		expect( widget.attr( 'aria-label' ) ).toBe( 'Lightbox' );
	} );

	it( 'should replace the dialog name when the active slide changes', () => {
		// Arrange
		lightbox.getSlide = () => ( {
			find: () => ( {
				attr: ( name ) => 'data-title' === name ? 'Second photo' : '',
			} ),
			attr: () => '',
		} );
		lightbox.getSettings = ( key ) => {
			const settings = {
				classes: {
					slideshow: {
						title: 'elementor-slideshow__title',
						description: 'elementor-slideshow__description',
					},
				},
			};

			return key ? settings[ key ] : settings;
		};
		lightbox.elements.$footer = {
			find: () => ( { text: jest.fn() } ),
		};

		// Act
		lightbox.updateFooterText();

		// Assert
		expect( widget.attr( 'aria-label' ) ).toBe( 'Second photo' );
	} );

	it( 'should keep a numeric image title as the dialog name', () => {
		// Arrange
		lightbox.getSlide = () => ( {
			find: () => ( {
				attr: ( name ) => 'data-title' === name ? '2024' : '',
			} ),
			attr: () => '',
		} );

		// Act
		lightbox.updateFooterText();

		// Assert
		expect( widget.attr( 'aria-label' ) ).toBe( '2024' );
	} );

	it( 'should use the video slide title when the slide has no image', () => {
		// Arrange
		lightbox.getSlide = () => ( {
			find: () => ( {
				attr: () => undefined,
			} ),
			attr: ( name ) => 'data-title' === name ? 'Product demo' : undefined,
		} );

		// Act
		lightbox.updateFooterText();

		// Assert
		expect( widget.attr( 'aria-label' ) ).toBe( 'Product demo' );
	} );

	it( 'should wrap Shift+Tab to the last button when focus is on the dialog container', () => {
		// Arrange
		const lastButton = { trigger: jest.fn() };
		const firstButton = { trigger: jest.fn() };
		const buttons = [ firstButton, lastButton ];
		buttons.each = ( callback ) => {
			buttons.forEach( ( _, index ) => callback( index ) );
		};
		buttons.last = () => lastButton;
		buttons.first = () => firstButton;
		global.jQuery = () => ( { is: () => false } );
		lightbox.showLightboxUi = jest.fn();
		lightbox.$buttons = buttons;
		const event = {
			which: 9,
			shiftKey: true,
			preventDefault: jest.fn(),
		};

		// Act
		lightbox.activeKeyDown( event );

		// Assert
		expect( event.preventDefault ).toHaveBeenCalled();
		expect( lastButton.trigger ).toHaveBeenCalledWith( 'focus' );
	} );

	it( 'should preserve numeric 0 as the dialog name on open', () => {
		// Act
		lightbox.showModal( {
			type: 'slideshow',
			slideshow: {
				slides: [ { title: 0 } ],
				swiper: { initialSlide: 0 },
			},
		} );

		// Assert
		expect( widget.attr( 'aria-label' ) ).toBe( '0' );
	} );
} );
