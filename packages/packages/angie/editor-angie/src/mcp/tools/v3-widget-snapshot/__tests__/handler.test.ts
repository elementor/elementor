import { classifyConvertibility } from '../convertibility';
import {
	collectComputedStyles,
	collectMatchedCss,
	collectSettings,
	getWidgetSnapshot,
	handleWidgetSnapshotTool,
} from '../handler';

type MockContainer = {
	id: string;
	model: { get: ( key: string ) => unknown; getTitle?: () => string };
	settings?: {
		controls?: Record< string, { type?: string; label?: string; section?: string; default?: unknown } >;
		get?: ( name: string ) => unknown;
	};
	view?: {
		$el?: HTMLElement[];
		controlsCSSParser?: { stylesheet?: { toString: () => string } };
	};
};

const setElementor = ( container: MockContainer | null, isAtomic = false ) => {
	window.elementor = {
		getContainer: jest.fn( () => container ),
		helpers: { isAtomicWidget: () => isAtomic },
		widgetsCache: { 'icon-box': { title: 'Icon Box' } },
		documents: { getCurrent: () => ( { id: 42 } ) },
	} as unknown as Window[ 'elementor' ];
};

const makeWidgetElement = (): HTMLElement => {
	const root = document.createElement( 'div' );
	root.className =
		'elementor-element elementor-element-abc123 elementor-widget elementor-widget-icon-box elementor-element-edit-mode';
	root.setAttribute( 'data-model-cid', 'c1' );
	root.innerHTML = `
		<div class="elementor-element-overlay"><ul></ul></div>
		<div class="elementor-widget-container">
			<div class="elementor-icon-box-wrapper">
				<div class="elementor-icon-box-icon"><span class="elementor-icon"><svg><path d=""></path></svg></span></div>
				<div class="elementor-icon-box-content">
					<h3 class="elementor-icon-box-title" contenteditable="true"><span>Fast delivery</span></h3>
					<p class="elementor-icon-box-description">Ships in a day.</p>
				</div>
			</div>
		</div>`;
	document.body.appendChild( root );

	return root;
};

const makeContainer = ( overrides: Partial< MockContainer > = {} ): MockContainer => {
	const values: Record< string, unknown > = {
		title_text: 'Fast delivery',
		description_text: 'Ships in a day.',
		selected_icon: { value: 'fas fa-truck', library: 'fa-solid' },
		link: { url: '', is_external: '' },
		title_size: 'h3',
		title_color: '#111111',
		icon_space: { unit: 'px', size: '' },
	};

	return {
		id: 'abc123',
		model: {
			get: ( key: string ) => ( { elType: 'widget', widgetType: 'icon-box' } )[ key ],
			getTitle: () => 'Icon Box',
		},
		settings: {
			controls: {
				section_icon: { type: 'section', label: 'Box' },
				title_text: {
					type: 'text',
					label: 'Title & Description',
					section: 'section_icon',
					default: 'This is the heading',
				},
				description_text: { type: 'textarea', label: 'Description', section: 'section_icon', default: '' },
				selected_icon: {
					type: 'icons',
					label: 'Icon',
					section: 'section_icon',
					default: { value: 'fas fa-star', library: 'fa-solid' },
				},
				link: { type: 'url', label: 'Link', section: 'section_icon', default: { url: '' } },
				title_size: { type: 'select', label: 'Title HTML Tag', section: 'section_icon', default: 'h3' },
				title_color: { type: 'color', label: 'Color', section: 'section_style_content', default: '' },
				icon_space: {
					type: 'slider',
					label: 'Spacing',
					section: 'section_style_icon',
					default: { unit: 'px', size: 15 },
				},
				_margin: { type: 'dimensions', label: 'Margin', section: '_section_style' },
			},
			get: ( name: string ) => values[ name ],
		},
		...overrides,
	};
};

describe( 'v3-widget-snapshot handler', () => {
	afterEach( () => {
		document.body.innerHTML = '';
		delete ( window as { elementor?: unknown } ).elementor;
	} );

	it( 'requires an element id', async () => {
		await expect( handleWidgetSnapshotTool( { elementId: '' } ) ).rejects.toThrow( 'elementId is required.' );
	} );

	it( 'rejects atomic elements and non-widgets', () => {
		// Arrange
		setElementor( makeContainer(), true );

		// Act & Assert
		expect( () => getWidgetSnapshot( { elementId: 'abc123' } ) ).toThrow( 'already an atomic element' );

		setElementor(
			makeContainer( {
				model: { get: ( key: string ) => ( { elType: 'container' } )[ key ] },
			} )
		);
		expect( () => getWidgetSnapshot( { elementId: 'abc123' } ) ).toThrow( 'is not a widget' );
	} );

	it( 'fails when the element is missing', () => {
		setElementor( null );

		expect( () => getWidgetSnapshot( { elementId: 'nope' } ) ).toThrow( 'Element with ID nope not found.' );
	} );

	it( 'keeps only the settings the user changed, with their labels and sections', () => {
		// Act
		const settings = collectSettings( makeContainer() as never );

		// Assert
		expect( settings.map( ( setting ) => setting.name ) ).toEqual( [
			'title_text',
			'description_text',
			'selected_icon',
			'title_color',
		] );
		expect( settings[ 0 ] ).toEqual( {
			name: 'title_text',
			label: 'Title & Description',
			type: 'text',
			section: 'section_icon',
			value: 'Fast delivery',
		} );
	} );

	it( 'returns the widget without editor markup, with its css and computed styles', () => {
		// Arrange
		const root = makeWidgetElement();
		root.style.color = 'rgb(17, 17, 17)';
		setElementor(
			makeContainer( {
				view: {
					$el: [ root ],
					controlsCSSParser: {
						stylesheet: {
							toString: () => '.elementor-element-abc123 .elementor-icon-box-title{color:#111111;}',
						},
					},
				},
			} )
		);

		// Act
		const snapshot = getWidgetSnapshot( { elementId: 'abc123' } );

		// Assert
		expect( snapshot ).toMatchObject( {
			elementId: 'abc123',
			documentId: 42,
			widgetType: 'icon-box',
			widgetTitle: 'Icon Box',
			css: '.elementor-element-abc123 .elementor-icon-box-title{color:#111111;}',
			truncated: [],
		} );
		expect( snapshot.html ).toContain( 'Fast delivery' );
		expect( snapshot.html ).not.toContain( 'elementor-element-overlay' );
		expect( snapshot.html ).not.toContain( 'data-model-cid' );
		expect( snapshot.html ).not.toContain( 'contenteditable' );
		expect( snapshot.html ).not.toContain( 'elementor-element-edit-mode' );
		expect( snapshot.computed[ 0 ].path ).toBe( 'div' );
		expect( snapshot.computed[ 0 ].styles.color ).toBe( 'rgb(17, 17, 17)' );

		const title = snapshot.computed.find( ( node ) => node.path.endsWith( 'h3.elementor-icon-box-title' ) );
		expect( title?.path ).toBe(
			'div.elementor-widget-container > div.elementor-icon-box-wrapper > div.elementor-icon-box-content > h3.elementor-icon-box-title'
		);

		const text = snapshot.computed.find( ( node ) => 'Fast delivery' === node.text );
		expect( text ).toBeDefined();
		expect( snapshot.computed.some( ( node ) => node.path.endsWith( 'path' ) ) ).toBe( false );
	} );

	it( 'works without a rendered view', () => {
		// Arrange
		setElementor( makeContainer() );

		// Act
		const snapshot = getWidgetSnapshot( { elementId: 'abc123' } );

		// Assert
		expect( snapshot.html ).toBe( '' );
		expect( snapshot.css ).toBe( '' );
		expect( snapshot.computed ).toEqual( [] );
	} );

	it( 'caps the computed nodes and says so', () => {
		// Arrange
		const root = document.createElement( 'div' );
		root.innerHTML = '<span></span>'.repeat( 50 );
		document.body.appendChild( root );
		const truncated: string[] = [];

		// Act
		const computed = collectComputedStyles( root, truncated );

		// Assert
		expect( computed ).toHaveLength( 40 );
		expect( truncated[ 0 ] ).toContain( '51 nodes' );
	} );
} );

describe( 'collectMatchedCss', () => {
	afterEach( () => {
		document.head.innerHTML = '';
		document.body.innerHTML = '';
	} );

	it( 'returns the stylesheet rules that apply to the widget nodes with the keyframes they use', () => {
		// Arrange
		const style = document.createElement( 'style' );
		style.textContent = `
			.elementor-headline-dynamic-wrapper svg path { stroke-dasharray: 1500; animation: elementor-headline-dash 10s infinite; }
			.elementor-headline-dynamic-wrapper::before { content: ''; }
			.elementor-editor-active .elementor-headline-dynamic-wrapper { outline: 1px solid red; }
			.some-other-widget { color: red; animation: unrelated-spin 1s; }
			@keyframes elementor-headline-dash { from { stroke-dashoffset: 1500; } to { stroke-dashoffset: 0; } }
			@keyframes unrelated-spin { to { transform: rotate(360deg); } }
		`;
		document.head.appendChild( style );

		const root = document.createElement( 'div' );
		root.innerHTML = '<span class="elementor-headline-dynamic-wrapper"><svg><path d="M0 0"></path></svg></span>';
		document.body.appendChild( root );
		const truncated: string[] = [];

		// Act
		const rules = collectMatchedCss( root, truncated );

		// Assert
		expect( rules ).toContain( 'stroke-dasharray: 1500' );
		expect( rules ).toContain( '.elementor-headline-dynamic-wrapper::before' );
		expect( rules ).toContain( '@keyframes elementor-headline-dash' );
		expect( rules ).not.toContain( 'some-other-widget' );
		expect( rules ).not.toContain( 'unrelated-spin' );
		expect( rules ).not.toContain( 'elementor-editor-active' );
		expect( truncated ).toEqual( [] );
	} );
} );

describe( 'classifyConvertibility', () => {
	it( 'converts a static widget', () => {
		expect(
			classifyConvertibility( { widgetType: 'icon-box', settings: [], html: '<div><h3>Hi</h3></div>' } )
		).toEqual( { status: 'convertible', reasons: [] } );
	} );

	it( 'refuses server-side, query and embed widgets by type', () => {
		[
			'form',
			'posts',
			'loop-grid',
			'nav-menu',
			'shortcode',
			'google_maps',
			'woocommerce-products',
			'theme-post-title',
		].forEach( ( widgetType ) => {
			const result = classifyConvertibility( { widgetType, settings: [], html: '' } );

			expect( result.status ).toBe( 'not_convertible' );
			expect( result.reasons ).toHaveLength( 1 );
		} );
	} );

	it( 'refuses an embedded video but converts a self-hosted one', () => {
		expect( classifyConvertibility( { widgetType: 'video', settings: [], html: '' } ).reasons[ 0 ] ).toContain(
			'youtube'
		);
		expect(
			classifyConvertibility( {
				widgetType: 'video',
				settings: [ { name: 'video_type', value: 'hosted' } ],
				html: '<video src="a.mp4"></video>',
			} ).status
		).toBe( 'convertible' );
	} );

	it( 'refuses dynamic tags, shortcodes and embed markup in otherwise static widgets', () => {
		expect(
			classifyConvertibility( {
				widgetType: 'heading',
				settings: [],
				html: '',
				dynamic: { title: '[elementor-tag]' },
			} ).reasons[ 0 ]
		).toContain( 'dynamic tags' );
		expect(
			classifyConvertibility( {
				widgetType: 'text-editor',
				settings: [ { name: 'editor', value: '<p>[contact-form-7 id="1"]</p>' } ],
				html: '',
			} ).reasons[ 0 ]
		).toContain( 'shortcode' );
		expect(
			classifyConvertibility( {
				widgetType: 'alert',
				settings: [],
				html: '<div><iframe src="x"></iframe></div>',
			} ).reasons[ 0 ]
		).toContain( '<iframe>' );
	} );

	it( 'hands the agent refusal instructions instead of the workflow', () => {
		setElementor(
			makeContainer( {
				model: {
					get: ( key: string ) => ( { elType: 'widget', widgetType: 'form' } )[ key ],
					getTitle: () => 'Form',
				},
			} )
		);

		const result = getWidgetSnapshot( { elementId: 'abc123' } );

		expect( result.convertibility.status ).toBe( 'not_convertible' );
		expect( result.instructions ).toContain( 'cannot be converted' );
		expect( result.instructions ).not.toContain( 'elementor/manage-widget' );
	} );
} );
