import { type PropType } from '@elementor/editor-props';

import { settingsTransformersRegistry } from '../../settings-transformers-registry';
import { createTransformer } from '../../transformers/create-transformer';
import {
	addElementRenderContext as withContext,
	registerElementRenderClassesResolver,
	registerElementRenderContextResolver,
} from '../element-render-context';

const NUMBER_PROP_TYPE = {
	kind: 'plain',
	key: 'number',
	default: { $$type: 'number', value: 2 },
	meta: {},
	settings: {},
} as PropType;

const STRING_PROP_TYPE = { kind: 'plain', key: 'string', default: null, meta: {}, settings: {} } as PropType;

describe( 'addElementRenderContext', () => {
	const unregisters: Array< () => void > = [];

	beforeAll( () => {
		settingsTransformersRegistry.register(
			'number',
			createTransformer( ( value: number ) => value )
		);
		settingsTransformersRegistry.register(
			'string',
			createTransformer( ( value: string ) => value )
		);
	} );

	afterEach( () => {
		unregisters.splice( 0 ).forEach( ( unregister ) => unregister() );
	} );

	it( "should put resolved classes before the element's own classes, once", async () => {
		// Arrange.
		unregisters.push(
			registerElementRenderClassesResolver( ( elementId ) =>
				elementId === 'el' ? [ 'context-class', 'own-class' ] : []
			)
		);

		// Act.
		const settings = await withContext( { classes: [ 'own-class' ], tag: 'p' }, 'el' );

		// Assert.
		expect( settings ).toEqual( { classes: [ 'context-class', 'own-class' ], tag: 'p' } );
	} );

	it( 'should add classes to an element without a classes setting', async () => {
		// Arrange.
		unregisters.push( registerElementRenderClassesResolver( () => [ 'context-class' ] ) );

		// Act.
		const settings = await withContext( {}, 'el' );

		// Assert.
		expect( settings ).toEqual( { classes: [ 'context-class' ] } );
	} );

	it( "should resolve the element's handler settings, defaults included, next to its classes", async () => {
		// Arrange.
		unregisters.push(
			registerElementRenderClassesResolver( () => [ 'context-class' ] ),
			registerElementRenderContextResolver( ( elementId ) =>
				elementId === 'root'
					? {
							handlerSettings: {
								handler: 'test/widgets/timer',
								schema: { duration: NUMBER_PROP_TYPE, message: STRING_PROP_TYPE },
								props: { message: { $$type: 'string', value: 'Done' } },
							},
					  }
					: null
			)
		);

		// Act.
		const settings = await withContext( { tag: 'div' }, 'root' );

		// Assert.
		expect( settings ).toEqual( {
			tag: 'div',
			classes: [ 'context-class' ],
			handler_settings: { handler: 'test/widgets/timer', values: { duration: 2, message: 'Done' } },
		} );
	} );

	it( "should add the element's part name when it belongs to a widget with a handler", async () => {
		// Arrange.
		unregisters.push( registerElementRenderContextResolver( () => ( { handlerPart: 'card' } ) ) );

		// Act.
		const settings = await withContext( { tag: 'div' }, 'card' );

		// Assert.
		expect( settings ).toEqual( { tag: 'div', handler_part: 'card' } );
	} );

	it( 'should return the same settings when nothing resolves', async () => {
		// Arrange.
		const original = { classes: [ 'own-class' ] };
		unregisters.push( registerElementRenderContextResolver( () => null ) );

		// Act.
		const settings = await withContext( original, 'el' );

		// Assert.
		expect( settings ).toBe( original );
	} );
} );
