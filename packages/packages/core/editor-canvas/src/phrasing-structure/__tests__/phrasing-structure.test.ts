import { dispatchCommandAfter } from 'test-utils';
import { type V1Element } from '@elementor/editor-elements';
import { notify } from '@elementor/editor-notifications';
import { __privateRunCommandSync as runCommandSync, blockCommand } from '@elementor/editor-v1-adapters';

import { initBlockInPhrasingPrevention } from '../prevent-block-in-phrasing-commands';
import { initPhrasingChildrenSync, syncPhrasingChildren } from '../sync-phrasing-children';

jest.mock( '@elementor/editor-notifications', () => ( { notify: jest.fn() } ) );

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommandSync: jest.fn(),
	blockCommand: jest.fn(),
	registerDataHook: jest.fn(),
} ) );

type ElementSpec = {
	id: string;
	type: string;
	settings?: Record< string, unknown >;
	children?: ElementSpec[];
};

const WIDGET_TYPES = [ 'e-heading', 'e-paragraph', 'e-tabs' ];

// The schema wraps every prop in a union with `overridable`, as the Components module does.
const overridable = ( propType: object ) => ( {
	kind: 'union',
	prop_types: { [ ( propType as { key: string } ).key ]: propType, overridable: { key: 'overridable' } },
} );

const CONTAINER_SCHEMA = {
	tag: overridable( { key: 'html-tag', settings: { enum: [ 'div', 'section', 'h2', 'p', 'span', 'button' ] } } ),
};

function setWidgetsCache() {
	( window as unknown as { elementor: unknown } ).elementor = {
		widgetsCache: {
			'e-flexbox': { phrasing_content: true, default_html_tag: 'div', atomic_props_schema: CONTAINER_SCHEMA },
			'e-div-block': { phrasing_content: true, default_html_tag: 'div', atomic_props_schema: CONTAINER_SCHEMA },
			'e-heading': {
				title: 'Heading',
				phrasing_content: true,
				default_html_tag: 'h2',
				html_tag_follows_link: false,
				atomic_props_schema: {
					tag: overridable( { key: 'string', settings: { enum: [ 'h2', 'h3', 'span' ] } } ),
				},
			},
			'e-paragraph': {
				title: 'Paragraph',
				phrasing_content: true,
				default_html_tag: 'p',
				html_tag_follows_link: false,
				atomic_props_schema: { tag: overridable( { key: 'string', settings: { enum: [ 'p', 'span' ] } } ) },
			},
			'e-tabs': { title: 'Tabs', phrasing_content: false, atomic_props_schema: {} },
		},
	};
}

function build( spec: ElementSpec, parent?: V1Element ): V1Element {
	const isWidget = WIDGET_TYPES.includes( spec.type );
	const settings: Record< string, unknown > = { ...( spec.settings ?? {} ) };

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
		settings: {
			get: ( key: string ) => settings[ key ],
			set: ( key: string, value: unknown ) => ( settings[ key ] = value ),
		},
		parent,
	} as unknown as V1Element;

	element.children = ( spec.children ?? [] ).map( ( child ) => build( child, element ) );

	return element;
}

function find( root: V1Element, id: string ): V1Element {
	const stack = [ root ];

	while ( stack.length ) {
		const element = stack.pop() as V1Element;

		if ( element.id === id ) {
			return element;
		}

		stack.push( ...( element.children ?? [] ) );
	}

	throw new Error( `No element ${ id }` );
}

const tagOf = ( element: V1Element ) => ( element.settings.get( 'tag' ) as { value?: string } | null )?.value ?? null;

const setTag = ( element: V1Element, value: string, $$type = 'html-tag' ) =>
	( element.settings as unknown as { set: ( k: string, v: unknown ) => void } ).set( 'tag', { $$type, value } );

describe( 'phrasing structure', () => {
	beforeEach( () => {
		setWidgetsCache();
		window.sessionStorage.clear();

		// Applies the internal set-settings the sync runs to the fake element.
		jest.mocked( runCommandSync ).mockImplementation( ( _command, args ) => {
			const { container, settings } = args as { container: V1Element; settings: { tag: unknown } };

			( container.settings as unknown as { set: ( k: string, v: unknown ) => void } ).set( 'tag', settings.tag );

			return undefined;
		} );
	} );

	afterEach( () => {
		jest.clearAllMocks();
		delete ( window as unknown as { elementor?: unknown } ).elementor;
	} );

	describe( 'syncPhrasingChildren', () => {
		it( 'makes every descendant inline when a container becomes a heading, and restores them after', () => {
			// Arrange.
			const root = build( {
				id: 'headline',
				type: 'e-flexbox',
				children: [
					{ id: 'before', type: 'e-paragraph' },
					{
						id: 'box',
						type: 'e-div-block',
						settings: { tag: { $$type: 'html-tag', value: 'section' } },
						children: [
							{ id: 'word', type: 'e-heading', settings: { tag: { $$type: 'string', value: 'h3' } } },
						],
					},
				],
			} );

			// Act.
			setTag( root, 'h2' );
			syncPhrasingChildren( root );

			// Assert.
			expect( tagOf( find( root, 'before' ) ) ).toBe( 'span' );
			expect( find( root, 'before' ).settings.get( 'tag' ) ).toEqual( { $$type: 'string', value: 'span' } );
			expect( find( root, 'box' ).settings.get( 'tag' ) ).toEqual( { $$type: 'html-tag', value: 'span' } );
			expect( tagOf( find( root, 'word' ) ) ).toBe( 'span' );

			// Act.
			setTag( root, 'div' );
			syncPhrasingChildren( root );

			// Assert.
			expect( find( root, 'before' ).settings.get( 'tag' ) ).toBeNull();
			expect( tagOf( find( root, 'box' ) ) ).toBe( 'section' );
			expect( tagOf( find( root, 'word' ) ) ).toBe( 'h3' );
		} );

		it( 'keeps a button inside a paragraph, but not inside a button', () => {
			// Arrange.
			const paragraph = build( {
				id: 'sentence',
				type: 'e-flexbox',
				settings: { tag: { $$type: 'html-tag', value: 'p' } },
				children: [
					{ id: 'cta', type: 'e-div-block', settings: { tag: { $$type: 'html-tag', value: 'button' } } },
				],
			} );
			const button = build( {
				id: 'outer',
				type: 'e-flexbox',
				settings: { tag: { $$type: 'html-tag', value: 'button' } },
				children: [
					{ id: 'inner', type: 'e-div-block', settings: { tag: { $$type: 'html-tag', value: 'button' } } },
				],
			} );

			// Act.
			syncPhrasingChildren( paragraph );
			syncPhrasingChildren( button );

			// Assert.
			expect( tagOf( find( paragraph, 'cta' ) ) ).toBe( 'button' );
			expect( tagOf( find( button, 'inner' ) ) ).toBe( 'span' );
		} );
	} );

	describe( 'initPhrasingChildrenSync', () => {
		it( 'follows the parent when its tag is set, also by undo and redo, which run no data hooks', () => {
			// Arrange.
			initPhrasingChildrenSync();

			const root = build( {
				id: 'headline',
				type: 'e-flexbox',
				children: [ { id: 'text', type: 'e-paragraph', settings: { tag: { $$type: 'string', value: 'p' } } } ],
			} );
			const setParentTag = ( value: string ) => {
				setTag( root, value );
				dispatchCommandAfter( 'document/elements/set-settings', {
					container: root,
					settings: { tag: { $$type: 'html-tag', value } },
				} );
			};

			// Act & Assert.
			setParentTag( 'h2' );
			expect( tagOf( find( root, 'text' ) ) ).toBe( 'span' );

			setParentTag( 'div' );
			expect( tagOf( find( root, 'text' ) ) ).toBe( 'p' );

			setParentTag( 'h2' );
			expect( tagOf( find( root, 'text' ) ) ).toBe( 'span' );
		} );

		it( 'ignores changes to other settings', () => {
			// Arrange.
			initPhrasingChildrenSync();

			const root = build( {
				id: 'headline',
				type: 'e-flexbox',
				settings: { tag: { $$type: 'html-tag', value: 'h2' } },
				children: [ { id: 'text', type: 'e-paragraph', settings: { tag: { $$type: 'string', value: 'p' } } } ],
			} );

			// Act.
			dispatchCommandAfter( 'document/elements/set-settings', { container: root, settings: { classes: {} } } );

			// Assert.
			expect( tagOf( find( root, 'text' ) ) ).toBe( 'p' );
		} );
	} );

	describe( 'command guards', () => {
		type Condition = ( args: Record< string, unknown > ) => boolean;

		const getCondition = ( command: string ): Condition => {
			const call = jest.mocked( blockCommand ).mock.calls.find( ( [ options ] ) => options.command === command );

			return call?.[ 0 ].condition as Condition;
		};

		beforeEach( () => {
			initBlockInPhrasingPrevention();
		} );

		it( 'blocks creating a block-only widget inside a heading container', () => {
			// Arrange.
			const root = build( {
				id: 'headline',
				type: 'e-flexbox',
				settings: { tag: { $$type: 'html-tag', value: 'h2' } },
			} );

			// Act.
			const blocked = getCondition( 'document/elements/create' )( {
				container: root,
				model: { elType: 'widget', widgetType: 'e-tabs' },
			} );
			const allowed = getCondition( 'document/elements/create' )( {
				container: root,
				model: { elType: 'widget', widgetType: 'e-paragraph' },
			} );

			// Assert.
			expect( blocked ).toBe( true );
			expect( allowed ).toBe( false );
			expect( notify ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'blocks moving a container that holds a block-only widget into a paragraph container', () => {
			// Arrange.
			const target = build( {
				id: 'sentence',
				type: 'e-flexbox',
				settings: { tag: { $$type: 'html-tag', value: 'p' } },
			} );
			const source = build( { id: 'box', type: 'e-div-block', children: [ { id: 'tabs', type: 'e-tabs' } ] } );

			// Act.
			const blocked = getCondition( 'document/elements/move' )( { containers: [ source ], target } );

			// Assert.
			expect( blocked ).toBe( true );
		} );

		it( 'turns a tag that is not allowed inside a heading container into span', () => {
			// Arrange.
			const root = build( {
				id: 'headline',
				type: 'e-flexbox',
				settings: { tag: { $$type: 'html-tag', value: 'h2' } },
				children: [
					{ id: 'title', type: 'e-heading', settings: { tag: { $$type: 'string', value: 'span' } } },
				],
			} );
			const settings: Record< string, unknown > = { tag: { $$type: 'string', value: 'h3' } };

			// Act.
			const blocked = getCondition( 'document/elements/set-settings' )( {
				container: find( root, 'title' ),
				settings,
			} );

			// Assert.
			expect( blocked ).toBe( false );
			expect( settings.tag ).toEqual( { $$type: 'string', value: 'span' } );
		} );

		it( 'blocks making a container a heading while it holds a block-only widget', () => {
			// Arrange.
			const root = build( { id: 'section', type: 'e-flexbox', children: [ { id: 'tabs', type: 'e-tabs' } ] } );

			// Act.
			const blocked = getCondition( 'document/elements/set-settings' )( {
				container: root,
				settings: { tag: { $$type: 'html-tag', value: 'h2' } },
			} );
			const allowed = getCondition( 'document/elements/set-settings' )( {
				container: root,
				settings: { tag: { $$type: 'html-tag', value: 'section' } },
			} );

			// Assert.
			expect( blocked ).toBe( true );
			expect( allowed ).toBe( false );
		} );
	} );
} );
