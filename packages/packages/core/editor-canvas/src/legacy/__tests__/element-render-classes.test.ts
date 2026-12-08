import {
	addElementRenderClasses as withContextClasses,
	registerElementRenderClassesResolver,
} from '../element-render-classes';

describe( 'addElementRenderClasses', () => {
	let unregister: () => void = () => {};

	afterEach( () => {
		unregister();
	} );

	it( "should put resolved classes before the element's own classes, once", () => {
		// Arrange.
		unregister = registerElementRenderClassesResolver( ( elementId ) =>
			elementId === 'el' ? [ 'context-class', 'own-class' ] : []
		);

		// Act.
		const settings = withContextClasses( { classes: [ 'own-class' ], tag: 'p' }, 'el' );

		// Assert.
		expect( settings ).toEqual( { classes: [ 'context-class', 'own-class' ], tag: 'p' } );
	} );

	it( 'should add classes to an element without a classes setting', () => {
		// Arrange.
		unregister = registerElementRenderClassesResolver( () => [ 'context-class' ] );

		// Act.
		const settings = withContextClasses( {}, 'el' );

		// Assert.
		expect( settings ).toEqual( { classes: [ 'context-class' ] } );
	} );

	it( 'should return the same settings when nothing resolves', () => {
		// Arrange.
		const original = { classes: [ 'own-class' ] };

		// Act.
		const settings = withContextClasses( original, 'el' );

		// Assert.
		expect( settings ).toBe( original );
	} );
} );
