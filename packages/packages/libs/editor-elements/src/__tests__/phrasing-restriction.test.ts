import {
	getBlockOnlyDescendantId,
	getPhrasingAncestor,
	getPhrasingRestriction,
	getRenderedHtmlTag,
	isTagAllowedByPhrasingRestriction,
} from '../phrasing-restriction';
import { type V1Element } from '../sync/types';

const elementsById = new Map< string, V1Element >();

jest.mock( '../sync/get-container', () => ( {
	getContainer: jest.fn( ( id: string ) => elementsById.get( id ) ?? null ),
} ) );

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
			'e-flexbox': { phrasing_content: true, default_html_tag: 'div', atomic_props_schema: CONTAINER_TAG_SCHEMA },
			'e-div-block': {
				phrasing_content: true,
				default_html_tag: 'div',
				atomic_props_schema: CONTAINER_TAG_SCHEMA,
			},
			'e-paragraph': {
				phrasing_content: true,
				default_html_tag: 'p',
				html_tag_follows_link: false,
				atomic_props_schema: TEXT_TAG_SCHEMA,
			},
			'e-tabs': { phrasing_content: false, default_html_tag: 'div', atomic_props_schema: {} },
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
		const ancestor = getPhrasingAncestor( 'text' );

		// Assert.
		expect( ancestor ).toEqual( { elementId: 'heading', tag: 'span', insideButton: true } );
		expect( getPhrasingAncestor( 'button' ) ).toBeNull();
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
		expect( getPhrasingAncestor( 'in-action' ) ).toBeNull();
		expect( getPhrasingAncestor( 'in-link' ) ).toBeNull();
		expect( getPhrasingRestriction( 'in-action' ) ).toEqual( { shouldRestrict: false } );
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
		expect( getPhrasingAncestor( 'part' ) ).toEqual( { elementId: 'heading', tag: 'h3', insideButton: true } );
	} );

	it( 'limits an element inside a heading container to inline tags', () => {
		// Arrange.
		build( {
			id: 'heading',
			type: 'e-flexbox',
			settings: { tag: tag( 'h2' ) },
			children: [ { id: 'part', type: 'e-div-block', settings: { tag: tag( 'span' ) } } ],
		} );

		// Act.
		const restriction = getPhrasingRestriction( 'part' );

		// Assert.
		expect( restriction ).toEqual( {
			shouldRestrict: true,
			reason: 'ancestor',
			elementId: 'heading',
			insideButton: false,
		} );
		expect( isTagAllowedByPhrasingRestriction( 'span', restriction ) ).toBe( true );
		expect( isTagAllowedByPhrasingRestriction( 'button', restriction ) ).toBe( true );
		expect( isTagAllowedByPhrasingRestriction( 'div', restriction ) ).toBe( false );
		expect( isTagAllowedByPhrasingRestriction( 'h3', restriction ) ).toBe( false );
	} );

	it( 'allows only span inside a button', () => {
		// Arrange.
		build( {
			id: 'button',
			type: 'e-flexbox',
			settings: { tag: tag( 'button' ) },
			children: [ { id: 'part', type: 'e-div-block' } ],
		} );

		// Act.
		const restriction = getPhrasingRestriction( 'part' );

		// Assert.
		expect( isTagAllowedByPhrasingRestriction( 'span', restriction ) ).toBe( true );
		expect( isTagAllowedByPhrasingRestriction( 'button', restriction ) ).toBe( false );
	} );

	it( 'keeps a container that holds a block-only element from becoming a heading, paragraph, inline or button', () => {
		// Arrange.
		build( {
			id: 'section',
			type: 'e-flexbox',
			children: [ { id: 'wrapper', type: 'e-div-block', children: [ { id: 'tabs', type: 'e-tabs' } ] } ],
		} );

		// Act.
		const restriction = getPhrasingRestriction( 'section' );

		// Assert.
		expect( getBlockOnlyDescendantId( 'section' ) ).toBe( 'tabs' );
		expect( restriction ).toEqual( { shouldRestrict: true, reason: 'descendant', elementId: 'tabs' } );
		expect( isTagAllowedByPhrasingRestriction( 'section', restriction ) ).toBe( true );
		expect( isTagAllowedByPhrasingRestriction( 'h2', restriction ) ).toBe( false );
		expect( isTagAllowedByPhrasingRestriction( 'p', restriction ) ).toBe( false );
		expect( isTagAllowedByPhrasingRestriction( 'button', restriction ) ).toBe( false );
	} );

	it( 'does not restrict a container with only inline-safe content', () => {
		// Arrange.
		build( {
			id: 'section',
			type: 'e-flexbox',
			children: [
				{ id: 'text', type: 'e-paragraph' },
				{ id: 'part', type: 'e-div-block' },
			],
		} );

		// Act & Assert.
		expect( getPhrasingRestriction( 'section' ) ).toEqual( { shouldRestrict: false } );
	} );
} );
