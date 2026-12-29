import {
	findPhrasingAncestor,
	getRenderedHtmlTag,
	getTagsAllowedInsidePhrasing,
	isPhrasingContainer,
} from '../phrasing-restriction';
import { type V1Element } from '../sync/types';

const elementsById = new Map< string, V1Element >();

type ElementSpec = {
	id: string;
	type: string;
	settings?: Record< string, unknown >;
	children?: ElementSpec[];
};

// The schema wraps every prop in a union with `overridable`, as the Components module does.
const overridable = ( propType: object ) => ( {
	kind: 'union',
	prop_types: { [ ( propType as { key: string } ).key ]: propType, overridable: { key: 'overridable' } },
} );

const CONTAINER_TAG_SCHEMA = {
	tag: overridable( { key: 'html-tag', settings: { enum: [ 'div', 'h2', 'p', 'span', 'button' ] } } ),
};
const TEXT_TAG_SCHEMA = { tag: overridable( { key: 'string', settings: { enum: [ 'p', 'span' ] } } ) };

function setWidgetsCache() {
	( window as unknown as { elementor: unknown } ).elementor = {
		widgetsCache: {
			'e-flexbox': { default_html_tag: 'div', atomic_props_schema: CONTAINER_TAG_SCHEMA },
			'e-div-block': {
				default_html_tag: 'div',
				atomic_props_schema: CONTAINER_TAG_SCHEMA,
			},
			'e-paragraph': {
				default_html_tag: 'p',
				html_tag_follows_link: false,
				atomic_props_schema: TEXT_TAG_SCHEMA,
			},
			'e-tabs': { default_html_tag: 'div', atomic_props_schema: {} },
		},
	};
}

function build( spec: ElementSpec, parent?: V1Element ): V1Element {
	const isWidget = spec.type === 'e-paragraph' || spec.type === 'e-tabs';
	const settings = spec.settings ?? {};

	const element = {
		id: spec.id,
		model: {
			get: ( key: string ) => {
				if ( 'widgetType' === key ) {
					return isWidget ? spec.type : undefined;
				}

				if ( 'elType' === key ) {
					return isWidget ? 'widget' : spec.type;
				}

				return undefined;
			},
		},
		settings: { get: ( key: string ) => settings[ key ] },
		parent,
	} as unknown as V1Element;

	element.children = ( spec.children ?? [] ).map( ( child ) => build( child, element ) );
	elementsById.set( spec.id, element );

	return element;
}

const tag = ( value: string ) => ( { $$type: 'html-tag', value } );

const ancestorOf = ( id: string ) => findPhrasingAncestor( elementsById.get( id )?.parent );

describe( 'phrasing-restriction', () => {
	beforeEach( () => {
		elementsById.clear();
		setWidgetsCache();
	} );

	afterEach( () => {
		delete ( window as unknown as { elementor?: unknown } ).elementor;
	} );

	it( 'reads the rendered tag: an action link makes a button, a link makes an a, then the tag setting', () => {
		// Arrange.
		build( { id: 'plain', type: 'e-flexbox' } );
		build( { id: 'heading', type: 'e-flexbox', settings: { tag: tag( 'h2' ) } } );
		build( {
			id: 'linked',
			type: 'e-flexbox',
			settings: { tag: tag( 'h2' ), link: { value: { destination: { value: 'https://example.com' } } } },
		} );
		build( {
			id: 'action',
			type: 'e-flexbox',
			settings: { link: { value: { destination: { value: { group: { value: 'action' } } } } } },
		} );

		// Act & Assert.
		expect( getRenderedHtmlTag( elementsById.get( 'plain' ) ) ).toBe( 'div' );
		expect( getRenderedHtmlTag( elementsById.get( 'heading' ) ) ).toBe( 'h2' );
		expect( getRenderedHtmlTag( elementsById.get( 'linked' ) ) ).toBe( 'a' );
		expect( getRenderedHtmlTag( elementsById.get( 'action' ) ) ).toBe( 'button' );
	} );

	it( 'finds the closest phrasing ancestor and whether a button is on the way', () => {
		// Arrange.
		build( {
			id: 'button',
			type: 'e-flexbox',
			settings: { tag: tag( 'button' ) },
			children: [
				{
					id: 'heading',
					type: 'e-div-block',
					settings: { tag: tag( 'span' ) },
					children: [ { id: 'text', type: 'e-paragraph' } ],
				},
			],
		} );

		// Act.
		const ancestor = ancestorOf( 'text' );

		// Assert.
		expect( ancestor ).toEqual( { elementId: 'heading', tag: 'span', insideButton: true } );
		expect( ancestorOf( 'button' ) ).toBeNull();
	} );

	it( 'leaves the children of a linked or action container free, as before', () => {
		// Arrange.
		const actionLink = { value: { destination: { value: { group: { value: 'action' } } } } };

		build( {
			id: 'action',
			type: 'e-flexbox',
			settings: { tag: tag( 'button' ), link: actionLink },
			children: [ { id: 'in-action', type: 'e-div-block' } ],
		} );
		build( {
			id: 'linked',
			type: 'e-flexbox',
			settings: { tag: tag( 'h2' ), link: { value: { destination: { value: 'https://example.com' } } } },
			children: [ { id: 'in-link', type: 'e-paragraph' } ],
		} );

		// Act & Assert.
		expect( ancestorOf( 'in-action' ) ).toBeNull();
		expect( ancestorOf( 'in-link' ) ).toBeNull();
		expect( isPhrasingContainer( elementsById.get( 'action' ) ) ).toBe( false );
	} );

	it( 'counts an action container as a button for a heading container inside it', () => {
		// Arrange.
		build( {
			id: 'action',
			type: 'e-flexbox',
			settings: { link: { value: { destination: { value: { group: { value: 'action' } } } } } },
			children: [
				{
					id: 'heading',
					type: 'e-div-block',
					settings: { tag: tag( 'h3' ) },
					children: [ { id: 'part', type: 'e-div-block' } ],
				},
			],
		} );

		// Act & Assert.
		expect( ancestorOf( 'part' ) ).toEqual( { elementId: 'heading', tag: 'h3', insideButton: true } );
	} );

	it( 'allows span, links and buttons inside a phrasing container, and only span inside a button', () => {
		// Act & Assert.
		expect( getTagsAllowedInsidePhrasing( false ) ).toEqual( [ 'span', 'a', 'button' ] );
		expect( getTagsAllowedInsidePhrasing( true ) ).toEqual( [ 'span' ] );
	} );
} );
