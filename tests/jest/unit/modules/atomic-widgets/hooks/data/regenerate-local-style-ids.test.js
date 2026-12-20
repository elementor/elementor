import { addChildToContainer, createContainer, setGlobalContainers } from '../../utils/container';

const BEFORE_HISTORY_ACTION = 'elementor/document/elements/create/before-history';

describe( 'Regenerate local style IDs', () => {
	let regenerateLocalStyleIds;
	let CreateCommand;
	let ImportCommand;

	let uniqueId = 0;

	beforeAll( async () => {
		global.elementorCommon = {
			helpers: {
				getUniqueId: () => ++uniqueId,
			},
		};

		global.elementor = {
			widgetsCache: {
				'e-heading': {
					atomic_props_schema: {
						classes: {
							kind: 'plain',
							key: 'classes',
							default: [],
						},
					},
				},
				'e-div-block': {
					atomic_props_schema: {
						classes: {
							kind: 'plain',
							key: 'classes',
							default: [],
						},
					},
				},
				'e-flexbox': {
					atomic_props_schema: {
						classes: {
							kind: 'plain',
							key: 'classes',
							default: [],
						},
					},
				},
			},
		};

		global.$e = {
			modules: {
				editor: {
					CommandContainerInternalBase: class {},
					document: {
						CommandHistoryBase: class {},
					},
				},
			},
		};

		( { regenerateLocalStyleIds } = await import( 'elementor/modules/atomic-widgets/assets/js/editor/utils/regenerate-local-style-ids' ) );
		( { Create: CreateCommand } = await import( 'elementor/assets/dev/js/editor/document/elements/commands/create' ) );
		( { Import: ImportCommand } = await import( 'elementor/assets/dev/js/editor/document/elements/commands/import' ) );
	} );

	afterAll( () => {
		delete global.$e;
		delete global.elementor;
		delete global.elementorCommon;
	} );

	beforeEach( () => {
		global.$e.internal = jest.fn();
		global.$e.run = jest.fn();
		global.elementor.hooks = {
			doAction: jest.fn(),
		};
		uniqueId = 0;
	} );

	afterEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should regenerate local style IDs for styled atomic widgets and nested children inside-out', () => {
		// Arrange
		const initialContainerStyle = {
			...createMockStyle( 'e-widget1-1' ),
		};

		const initialStyle = {
			...createMockStyle( 'e-widget2-1' ),
			...createMockStyle( 'e-widget2-2' ),
		};

		const initialNestedStyle = {
			...createMockStyle( 'e-widget3-1' ),
		};

		const container = createContainer( {
			widgetType: 'e-div-block',
			elType: 'e-div-block',
			id: 'widget1',
			styles: initialContainerStyle,
			settings: {
				classes: createMockClassPropValue( 'e-widget1-1' ),
			},
		} );

		const styledElement = createContainer( {
			widgetType: 'e-heading',
			elType: 'widget',
			id: 'widget2',
			styles: initialStyle,
			settings: {
				classes1: createMockClassPropValue( 'e-widget2-1' ),
				classes2: createMockClassPropValue( 'e-widget2-2' ),
			},
		} );

		const nestedStyledElement = createContainer( {
			widgetType: 'e-heading',
			elType: 'widget',
			id: 'widget3',
			styles: initialNestedStyle,
			settings: {
				classes: createMockClassPropValue( 'e-widget3-1' ),
			},
		} );

		const duplicatedStyledElement = createContainer( {
			widgetType: 'e-heading',
			elType: 'widget',
			id: 'widget4',
			styles: initialStyle,
			settings: {
				classes1: createMockClassPropValue( 'e-widget2-1' ),
				classes2: createMockClassPropValue( 'e-widget2-2' ),
			},
		} );

		const duplicatedNestedStyledElement = createContainer( {
			widgetType: 'e-heading',
			elType: 'widget',
			id: 'widget5',
			styles: initialNestedStyle,
			settings: {
				classes: createMockClassPropValue( 'e-widget3-1' ),
			},
		} );

		addChildToContainer( container, styledElement );
		addChildToContainer( styledElement, nestedStyledElement );
		addChildToContainer( container, duplicatedStyledElement );
		addChildToContainer( duplicatedStyledElement, duplicatedNestedStyledElement );
		setGlobalContainers( [ container, styledElement, nestedStyledElement, duplicatedStyledElement, duplicatedNestedStyledElement ] );

		const setSettingsCommand = jest.spyOn( global.$e, 'internal' );

		// Act
		regenerateLocalStyleIds( duplicatedStyledElement );

		// Assert
		expect( container.model.get( 'styles' ) ).toEqual( initialContainerStyle );
		expect( styledElement.model.get( 'styles' ) ).toEqual( initialStyle );
		expect( nestedStyledElement.model.get( 'styles' ) ).toEqual( initialNestedStyle );

		expect( duplicatedNestedStyledElement.model.get( 'styles' ) ).toEqual( {
			...createMockStyle( 'e-widget5-1' ),
		} );

		expect( duplicatedStyledElement.model.get( 'styles' ) ).toEqual( {
			...createMockStyle( 'e-widget4-2' ),
			...createMockStyle( 'e-widget4-3' ),
		} );

		expect( setSettingsCommand ).toBeCalledWith( 'document/elements/set-settings', {
			container: duplicatedNestedStyledElement,
			settings: {
				classes: createMockClassPropValue( 'e-widget5-1' ),
			},
		} );

		expect( setSettingsCommand ).toBeCalledWith( 'document/elements/set-settings', {
			container: duplicatedStyledElement,
			settings: {
				classes1: createMockClassPropValue( 'e-widget4-2' ),
				classes2: createMockClassPropValue( 'e-widget4-3' ),
			},
		} );
	} );

	it( 'should not do anything if no styled elements are present', () => {
		// Arrange
		const container = createContainer( {
			widgetType: 'e-div-block',
			elType: 'e-div-block',
			id: '123',
			styles: {},
			settings: {
				classes: createMockClassesPropValue( [] ),
			},
		} );

		const nonStyledElement = createContainer( {
			widgetType: 'e-heading',
			elType: 'widget',
			id: '456',
			styles: {},
			settings: {
				classes: createMockClassesPropValue( [] ),
			},
		} );

		const duplicatedNonStyledElement = createContainer( {
			widgetType: 'e-heading',
			elType: 'widget',
			id: '567',
			styles: {},
			settings: {
				classes: createMockClassesPropValue( [] ),
			},
		} );

		addChildToContainer( container, nonStyledElement );
		addChildToContainer( container, duplicatedNonStyledElement );
		setGlobalContainers( [ container, nonStyledElement, duplicatedNonStyledElement ] );

		const setSettingsCommand = jest.spyOn( global.$e, 'internal' );

		// Act
		regenerateLocalStyleIds( duplicatedNonStyledElement );

		// Assert
		expect( setSettingsCommand ).not.toBeCalled();
	} );

	describe( 'Create command before-history regeneration', () => {
		let loggedSubItems;

		const createCommandInstance = ( { isHistoryActive = true } = {} ) => {
			const command = new CreateCommand();

			command.history = {};
			command.isHistoryActive = () => isHistoryActive;

			return command;
		};

		beforeEach( () => {
			loggedSubItems = [];

			global.$e.internal = jest.fn( ( command, args ) => {
				if ( 'document/elements/set-settings' === command ) {
					args.container.settings.set( args.settings );
				}

				if ( 'document/history/log-sub-item' === command ) {
					loggedSubItems.push( createMockSubItem( args ) );
				}
			} );

			global.elementor.hooks = {
				doAction: jest.fn( ( hookName, createdContainer ) => {
					if ( BEFORE_HISTORY_ACTION === hookName ) {
						regenerateLocalStyleIds( createdContainer );
					}
				} ),
			};
		} );

		it( 'should regenerate style IDs before logging history on clone and replay the same IDs on redo', () => {
			// Arrange
			const duplicatedParent = createContainer( {
				widgetType: 'e-flexbox',
				elType: 'e-flexbox',
				id: 'copy-parent',
				styles: createMockStyle( 'e-source-parent-1' ),
				settings: {
					classes: createMockClassesPropValue( [ 'g-global-parent', 'e-source-parent-1' ] ),
				},
			} );

			const duplicatedChild = createContainer( {
				widgetType: 'e-heading',
				elType: 'widget',
				id: 'copy-child',
				styles: createMockStyle( 'e-source-child-1' ),
				settings: {
					classes: createMockClassesPropValue( [ 'e-source-child-1', 'g-global-child' ] ),
				},
			} );

			addChildToContainer( duplicatedParent, duplicatedChild );
			setGlobalContainers( [ duplicatedParent, duplicatedChild ] );

			const parentContainer = createParentContainerWithAddElement( duplicatedParent );
			const createCommand = createCommandInstance();

			// Act
			createCommand.apply( {
				container: parentContainer,
				model: duplicatedParent.model.toJSON(),
				options: { at: 1, clone: true },
			} );

			expect( loggedSubItems ).toHaveLength( 1 );

			const subAddItem = loggedSubItems[ 0 ];

			CreateCommand.restore( subAddItem, true );
			CreateCommand.restore( subAddItem, true );

			const [ firstRedoCall, secondRedoCall ] = global.$e.run.mock.calls;
			const firstRedoModel = firstRedoCall[ 1 ].model;
			const secondRedoModel = secondRedoCall[ 1 ].model;

			// Assert
			expect( global.elementor.hooks.doAction ).toHaveBeenCalledTimes( 1 );
			expect( global.elementor.hooks.doAction ).toHaveBeenCalledWith( BEFORE_HISTORY_ACTION, duplicatedParent );

			expect( firstRedoCall[ 0 ] ).toBe( 'document/elements/create' );
			expect( firstRedoCall[ 1 ].options.clone ).toBe( false );

			expect( firstRedoModel.styles ).toEqual( createMockStyle( 'e-copy-parent-2' ) );
			expect( firstRedoModel.settings.classes ).toEqual(
				createMockClassesPropValue( [ 'g-global-parent', 'e-copy-parent-2' ] ),
			);

			expect( firstRedoModel.elements ).toHaveLength( 1 );
			expect( firstRedoModel.elements[ 0 ].styles ).toEqual( createMockStyle( 'e-copy-child-1' ) );
			expect( firstRedoModel.elements[ 0 ].settings.classes ).toEqual(
				createMockClassesPropValue( [ 'e-copy-child-1', 'g-global-child' ] ),
			);

			expect( secondRedoModel ).toEqual( firstRedoModel );
		} );

		it( 'should regenerate nested child style IDs before logging history on forkLocalStyleIds and disable it on redo', () => {
			// Arrange
			const importedWrapper = createContainer( {
				widgetType: 'e-div-block',
				elType: 'e-div-block',
				id: 'import-wrapper',
				styles: {},
				settings: {
					classes: createMockClassesPropValue( [ 'g-wrapper-class' ] ),
				},
			} );

			const importedStyledChild = createContainer( {
				widgetType: 'e-heading',
				elType: 'widget',
				id: 'import-child',
				styles: createMockStyle( 'e-template-child-1' ),
				settings: {
					classes: createMockClassesPropValue( [ 'e-template-child-1', 'g-child-class' ] ),
				},
			} );

			addChildToContainer( importedWrapper, importedStyledChild );
			setGlobalContainers( [ importedWrapper, importedStyledChild ] );

			const parentContainer = createParentContainerWithAddElement( importedWrapper );
			const createCommand = createCommandInstance();

			// Act
			createCommand.apply( {
				container: parentContainer,
				model: importedWrapper.model.toJSON(),
				options: { at: 0, forkLocalStyleIds: true },
			} );

			const subAddItem = loggedSubItems[ 0 ];

			CreateCommand.restore( subAddItem, true );

			const [ redoCall ] = global.$e.run.mock.calls;
			const restoredModel = redoCall[ 1 ].model;

			// Assert
			expect( redoCall[ 1 ].options.forkLocalStyleIds ).toBe( false );
			expect( restoredModel.settings.classes ).toEqual( createMockClassesPropValue( [ 'g-wrapper-class' ] ) );
			expect( restoredModel.elements[ 0 ].styles ).toEqual( createMockStyle( 'e-import-child-1' ) );
			expect( restoredModel.elements[ 0 ].settings.classes ).toEqual(
				createMockClassesPropValue( [ 'e-import-child-1', 'g-child-class' ] ),
			);
		} );

		it( 'should not run before-history regeneration for normal create, move, or redo', () => {
			// Arrange
			const element = createContainer( {
				widgetType: 'e-heading',
				elType: 'widget',
				id: 'moved-1',
				styles: createMockStyle( 'e-moved-1-original' ),
				settings: {
					classes: createMockClassesPropValue( [ 'e-moved-1-original' ] ),
				},
			} );

			setGlobalContainers( [ element ] );

			const parentContainer = createParentContainerWithAddElement( element );
			const createCommand = createCommandInstance();

			// Act
			createCommand.apply( {
				container: parentContainer,
				model: element.model.toJSON(),
				options: { at: 0, clone: false, forkLocalStyleIds: false },
			} );

			// Assert
			expect( global.elementor.hooks.doAction ).not.toHaveBeenCalled();
			expect( element.model.get( 'styles' ) ).toEqual( createMockStyle( 'e-moved-1-original' ) );
			expect( loggedSubItems[ 0 ].get( 'data' ).modelToRestore.styles ).toEqual(
				createMockStyle( 'e-moved-1-original' ),
			);
		} );

		it( 'should pass forkLocalStyleIds from Import command without mutating caller options', () => {
			// Arrange
			const importCommand = new ImportCommand();
			const parentContainer = {
				view: {
					collection: {
						length: 2,
					},
				},
			};
			const callerOptions = { edit: false };
			const modelA = { id: 'a', elType: 'e-div-block' };
			const modelB = { id: 'b', elType: 'e-flexbox' };

			// Act
			importCommand.apply( {
				container: parentContainer,
				data: { content: [ modelA, modelB ] },
				options: callerOptions,
			} );

			// Assert
			expect( global.$e.run ).toHaveBeenNthCalledWith( 1, 'document/elements/create', {
				container: parentContainer,
				model: modelA,
				options: { edit: false, at: 2, forkLocalStyleIds: true },
			} );
			expect( global.$e.run ).toHaveBeenNthCalledWith( 2, 'document/elements/create', {
				container: parentContainer,
				model: modelB,
				options: { edit: false, at: 3, forkLocalStyleIds: true },
			} );
			expect( callerOptions ).toEqual( { edit: false } );
		} );

		it( 'should regenerate style IDs when history is inactive and not throw when elementor.hooks is unavailable', () => {
			// Arrange
			const duplicatedElement = createContainer( {
				widgetType: 'e-heading',
				elType: 'widget',
				id: 'copy-no-history',
				styles: createMockStyle( 'e-source-no-history' ),
				settings: {
					classes: createMockClassesPropValue( [ 'e-source-no-history' ] ),
				},
			} );

			setGlobalContainers( [ duplicatedElement ] );

			const parentContainer = createParentContainerWithAddElement( duplicatedElement );
			const createCommand = createCommandInstance( { isHistoryActive: false } );

			// Act
			createCommand.apply( {
				container: parentContainer,
				model: duplicatedElement.model.toJSON(),
				options: { clone: true },
			} );

			// Assert
			expect( duplicatedElement.model.get( 'styles' ) ).toEqual( createMockStyle( 'e-copy-no-history-1' ) );
			expect( loggedSubItems ).toHaveLength( 0 );

			// Arrange
			delete global.elementor.hooks;

			// Act & Assert
			expect( () => createCommand.apply( {
				container: parentContainer,
				model: duplicatedElement.model.toJSON(),
				options: { clone: true },
			} ) ).not.toThrow();
		} );
	} );
} );

const createMockStyle = ( id ) => ( {
	[ id ]: {
		id,
		label: 'local',
		type: 'class',
		variants: [],
	},
} );

const createMockClassPropValue = ( id ) => createMockClassesPropValue( [ id ] );

const createMockClassesPropValue = ( ids ) => ( {
	$$type: 'classes',
	value: ids,
} );

const createMockSubItem = ( attributes ) => ( {
	get: ( key ) => attributes[ key ],
} );

const createParentContainerWithAddElement = ( createdContainer ) => {
	const parentContainer = {
		id: 'doc-root',
		lookup: () => parentContainer,
		view: {
			isDestroyed: false,
			addElement: jest.fn( () => ( {
				getContainer: () => createdContainer,
			} ) ),
		},
	};

	return parentContainer;
};
