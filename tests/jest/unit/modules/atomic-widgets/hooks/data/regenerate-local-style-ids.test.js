import { addChildToContainer, createContainer, setGlobalContainers } from '../../utils/container';

describe( 'Regenerate local style IDs', () => {
	let duplicateHook;
	let pasteHook;
	let importHook;
	let CreateCommand;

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
				hookData: {
					After: class {},
				},
				editor: {
					CommandContainerInternalBase: class {
					},
					document: {
						CommandHistoryBase: class {
						},
					},
				},
			},
		};

		const { Create } = await import( 'elementor/assets/dev/js/editor/document/elements/commands/create' );
		const { DuplicateElement } = await import( 'elementor/modules/atomic-widgets/assets/js/editor/hooks/data/regenerate-local-style-ids/duplicate-element' );
		const { PasteElement } = await import( 'elementor/modules/atomic-widgets/assets/js/editor/hooks/data/regenerate-local-style-ids/paste-element' );
		const { ImportElement } = await import( 'elementor/modules/atomic-widgets/assets/js/editor/hooks/data/regenerate-local-style-ids/import-element' );

		CreateCommand = Create;
		duplicateHook = new DuplicateElement();
		pasteHook = new PasteElement();
		importHook = new ImportElement();
	} );

	afterAll( async () => {
		delete global.$e;
		delete global.elementor;
		delete global.elementorCommon;
	} );

	beforeEach( () => {
		global.$e.internal = jest.fn();
		uniqueId = 0;
	} );

	afterEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should detect all duplicated styled atomic widgets on create', async () => {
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
		duplicateHook.apply( {}, [ duplicatedStyledElement ] );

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

	it( 'should not do anything if no styled elements are duplicated on create', async () => {
		// Arrange
		const container = createContainer( {
			widgetType: 'e-div-block',
			elType: 'e-div-block',
			id: '123',
			styles: {},
			settings: {
				classes: {
					$$type: 'classes',
					value: [],
				},
			},
		} );

		const nonStyledElement = createContainer( {
			widgetType: 'e-heading',
			elType: 'widget',
			id: '456',
			styles: {},
			settings: {
				classes: {
					$$type: 'classes',
					value: [],
				},
			},
		} );

		const duplicatedNonStyledElement = createContainer( {
			widgetType: 'e-heading',
			elType: 'widget',
			id: '567',
			styles: {},
			settings: {
				classes: {
					$$type: 'classes',
					value: [],
				},
			},
		} );

		addChildToContainer( container, nonStyledElement );
		addChildToContainer( container, duplicatedNonStyledElement );
		setGlobalContainers( [ container, nonStyledElement, duplicatedNonStyledElement ] );

		const setSettingsCommand = jest.spyOn( global.$e, 'internal' );

		// Act
		duplicateHook.apply( {}, [ duplicatedNonStyledElement ] );

		// Assert
		expect( setSettingsCommand ).not.toBeCalled();
	} );

	describe( 'History modelToRestore synchronization', () => {
		beforeEach( () => {
			global.$e.run = jest.fn();
			global.$e.internal = jest.fn( ( command, args ) => {
				if ( 'document/elements/set-settings' === command ) {
					args.container.settings.set( args.settings );
				}
			} );
		} );

		it( 'should update history modelToRestore for duplicated element and nested children while preserving global classes on redo', () => {
			// Arrange
			const parentContainer = createContainer( {
				widgetType: 'document',
				elType: 'document',
				id: 'doc-root',
			} );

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

			const subAddItem = createMockSubItem( {
				type: 'sub-add',
				container: parentContainer,
				options: { at: 1, clone: true },
				data: {
					containerToRestore: duplicatedParent,
					modelToRestore: duplicatedParent.model.toJSON(),
				},
			} );

			setMockDocumentHistory( createMockHistory( {
				currentId: 101,
				items: [
					createMockHistoryItem( 101, [ subAddItem ] ),
				],
			} ) );

			// Act
			duplicateHook.apply( {}, duplicatedParent );

			CreateCommand.restore( subAddItem, true );
			CreateCommand.restore( subAddItem, true );

			const [ firstRedoCall, secondRedoCall ] = global.$e.run.mock.calls;
			const firstRedoModel = firstRedoCall[ 1 ].model;
			const secondRedoModel = secondRedoCall[ 1 ].model;

			// Assert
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

		it( 'should update each sub-add item on multi-element duplicate without mutating unrelated history items', () => {
			// Arrange
			const firstCopy = createContainer( {
				widgetType: 'e-heading',
				elType: 'widget',
				id: 'copy-1',
				styles: createMockStyle( 'e-src-1-a' ),
				settings: {
					classes: createMockClassesPropValue( [ 'e-src-1-a', 'g-shared' ] ),
				},
			} );

			const secondCopy = createContainer( {
				widgetType: 'e-heading',
				elType: 'widget',
				id: 'copy-2',
				styles: createMockStyle( 'e-src-2-a' ),
				settings: {
					classes: createMockClassesPropValue( [ 'e-src-2-a' ] ),
				},
			} );

			const unrelatedElement = createContainer( {
				widgetType: 'e-heading',
				elType: 'widget',
				id: 'older-1',
				styles: createMockStyle( 'e-older-1-a' ),
				settings: {
					classes: createMockClassesPropValue( [ 'e-older-1-a' ] ),
				},
			} );

			setGlobalContainers( [ firstCopy, secondCopy, unrelatedElement ] );

			const firstSubAdd = createMockSubItem( {
				type: 'sub-add',
				data: {
					containerToRestore: firstCopy,
					modelToRestore: firstCopy.model.toJSON(),
				},
			} );

			const secondSubAdd = createMockSubItem( {
				type: 'sub-add',
				data: {
					containerToRestore: secondCopy,
					modelToRestore: secondCopy.model.toJSON(),
				},
			} );

			const metadataSubItem = createMockSubItem( {
				type: 'duplicate',
				data: {
					containerToRestore: firstCopy,
					modelToRestore: firstCopy.model.toJSON(),
				},
			} );

			const unrelatedSnapshot = unrelatedElement.model.toJSON();
			const olderSubAdd = createMockSubItem( {
				type: 'sub-add',
				data: {
					containerToRestore: unrelatedElement,
					modelToRestore: unrelatedSnapshot,
				},
			} );

			setMockDocumentHistory( createMockHistory( {
				currentId: 202,
				items: [
					createMockHistoryItem( 202, [ secondSubAdd, firstSubAdd, metadataSubItem ] ),
					createMockHistoryItem( 100, [ olderSubAdd ] ),
				],
			} ) );

			// Act
			duplicateHook.apply( {}, [ firstCopy, secondCopy ] );

			// Assert
			expect( firstSubAdd.get( 'data' ).modelToRestore.styles ).toEqual( createMockStyle( 'e-copy-1-1' ) );
			expect( firstSubAdd.get( 'data' ).modelToRestore.settings.classes ).toEqual(
				createMockClassesPropValue( [ 'e-copy-1-1', 'g-shared' ] ),
			);

			expect( secondSubAdd.get( 'data' ).modelToRestore.styles ).toEqual( createMockStyle( 'e-copy-2-2' ) );
			expect( secondSubAdd.get( 'data' ).modelToRestore.settings.classes ).toEqual(
				createMockClassesPropValue( [ 'e-copy-2-2' ] ),
			);

			expect( metadataSubItem.get( 'data' ).modelToRestore.styles ).toEqual( createMockStyle( 'e-src-1-a' ) );
			expect( olderSubAdd.get( 'data' ).modelToRestore ).toEqual( unrelatedSnapshot );
		} );

		it( 'should update history modelToRestore on paste for single and nested multi-target results', () => {
			// Arrange
			const pastedSingle = createContainer( {
				widgetType: 'e-flexbox',
				elType: 'e-flexbox',
				id: 'paste-1',
				styles: createMockStyle( 'e-source-1' ),
				settings: {
					classes: createMockClassesPropValue( [ 'g-global-1', 'e-source-1' ] ),
				},
			} );

			const pastedNestedA = createContainer( {
				widgetType: 'e-heading',
				elType: 'widget',
				id: 'paste-2',
				styles: createMockStyle( 'e-source-2' ),
				settings: {
					classes: createMockClassesPropValue( [ 'e-source-2' ] ),
				},
			} );

			const pastedNestedB = createContainer( {
				widgetType: 'e-heading',
				elType: 'widget',
				id: 'paste-3',
				styles: createMockStyle( 'e-source-3' ),
				settings: {
					classes: createMockClassesPropValue( [ 'e-source-3', 'g-global-3' ] ),
				},
			} );

			setGlobalContainers( [ pastedSingle, pastedNestedA, pastedNestedB ] );

			const singleSubAdd = createMockSubItem( {
				type: 'sub-add',
				data: {
					containerToRestore: pastedSingle,
					modelToRestore: pastedSingle.model.toJSON(),
				},
			} );

			setMockDocumentHistory( createMockHistory( {
				currentId: 301,
				items: [ createMockHistoryItem( 301, [ singleSubAdd ] ) ],
			} ) );

			// Act
			pasteHook.apply( {}, pastedSingle );

			// Assert
			expect( singleSubAdd.get( 'data' ).modelToRestore.styles ).toEqual( createMockStyle( 'e-paste-1-1' ) );
			expect( singleSubAdd.get( 'data' ).modelToRestore.settings.classes ).toEqual(
				createMockClassesPropValue( [ 'g-global-1', 'e-paste-1-1' ] ),
			);

			// Arrange
			const nestedSubAddA = createMockSubItem( {
				type: 'sub-add',
				data: {
					containerToRestore: pastedNestedA,
					modelToRestore: pastedNestedA.model.toJSON(),
				},
			} );

			const nestedSubAddB = createMockSubItem( {
				type: 'sub-add',
				data: {
					containerToRestore: pastedNestedB,
					modelToRestore: pastedNestedB.model.toJSON(),
				},
			} );

			setMockDocumentHistory( createMockHistory( {
				currentId: 302,
				items: [ createMockHistoryItem( 302, [ nestedSubAddB, nestedSubAddA ] ) ],
			} ) );

			// Act
			pasteHook.apply( {}, [ [ pastedNestedA, pastedNestedB ] ] );

			// Assert
			expect( nestedSubAddA.get( 'data' ).modelToRestore.styles ).toEqual( createMockStyle( 'e-paste-2-2' ) );
			expect( nestedSubAddA.get( 'data' ).modelToRestore.settings.classes ).toEqual(
				createMockClassesPropValue( [ 'e-paste-2-2' ] ),
			);

			expect( nestedSubAddB.get( 'data' ).modelToRestore.styles ).toEqual( createMockStyle( 'e-paste-3-3' ) );
			expect( nestedSubAddB.get( 'data' ).modelToRestore.settings.classes ).toEqual(
				createMockClassesPropValue( [ 'e-paste-3-3', 'g-global-3' ] ),
			);
		} );

		it( 'should update history modelToRestore on import when nested child has local styles', () => {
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

			const importSubAdd = createMockSubItem( {
				type: 'sub-add',
				data: {
					containerToRestore: importedWrapper,
					modelToRestore: importedWrapper.model.toJSON(),
				},
			} );

			setMockDocumentHistory( createMockHistory( {
				currentId: 401,
				items: [ createMockHistoryItem( 401, [ importSubAdd ] ) ],
			} ) );

			// Act
			importHook.apply( {}, [ importedWrapper ] );

			// Assert
			const restoredModel = importSubAdd.get( 'data' ).modelToRestore;

			expect( restoredModel.settings.classes ).toEqual( createMockClassesPropValue( [ 'g-wrapper-class' ] ) );
			expect( restoredModel.elements[ 0 ].styles ).toEqual( createMockStyle( 'e-import-child-1' ) );
			expect( restoredModel.elements[ 0 ].settings.classes ).toEqual(
				createMockClassesPropValue( [ 'e-import-child-1', 'g-child-class' ] ),
			);
		} );

		it( 'should regenerate style IDs without throwing when history is inactive or has no active log', () => {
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

			const snapshot = duplicatedElement.model.toJSON();
			const existingSubAdd = createMockSubItem( {
				type: 'sub-add',
				data: {
					containerToRestore: duplicatedElement,
					modelToRestore: snapshot,
				},
			} );

			setGlobalContainers( [ duplicatedElement ] );
			setMockDocumentHistory( createMockHistory( {
				active: false,
				currentId: 501,
				items: [ createMockHistoryItem( 501, [ existingSubAdd ] ) ],
			} ) );

			// Act
			duplicateHook.apply( {}, duplicatedElement );

			// Assert
			expect( duplicatedElement.model.get( 'styles' ) ).toEqual( createMockStyle( 'e-copy-no-history-1' ) );
			expect( existingSubAdd.get( 'data' ).modelToRestore ).toEqual( snapshot );

			// Arrange
			setMockDocumentHistory( createMockHistory( {
				active: true,
				currentId: null,
				items: [ createMockHistoryItem( 501, [ existingSubAdd ] ) ],
			} ) );

			// Act
			duplicateHook.apply( {}, duplicatedElement );
			pasteHook.apply( {}, false );

			// Assert
			expect( duplicatedElement.model.get( 'styles' ) ).toEqual( createMockStyle( 'e-copy-no-history-2' ) );
			expect( existingSubAdd.get( 'data' ).modelToRestore ).toEqual( snapshot );
		} );
	} );
} );

const createMockStyle = ( id ) => ( {
	[ id ]: {
		id,
		label: 'Local',
		type: 'class',
		variants: [],
	},
} );

const createMockClassPropValue = ( id ) => createMockClassesPropValue( [ id ] );

const createMockClassesPropValue = ( ids ) => ( {
	$$type: 'classes',
	value: ids,
} );

const createMockSubItem = ( attributes ) => {
	let state = { ...attributes };

	return {
		get: ( key ) => state[ key ],
		set: ( key, value ) => {
			state = { ...state, [ key ]: value };
		},
	};
};

const createMockHistoryItem = ( id, subItems ) => ( {
	id,
	get: ( key ) => {
		if ( 'id' === key ) {
			return id;
		}

		if ( 'items' === key ) {
			return {
				models: subItems,
				forEach: ( cb ) => subItems.forEach( cb ),
			};
		}

		return undefined;
	},
} );

const createMockHistory = ( { active = true, currentId = null, items = [] } = {} ) => ( {
	getActive: () => active,
	getCurrentId: () => currentId,
	getItems: () => ( {
		findWhere: ( query ) => items.find( ( item ) => item.id === query.id ) ?? null,
	} ),
} );

const setMockDocumentHistory = ( history ) => {
	global.elementor = {
		...global.elementor,
		documents: {
			getCurrent: () => ( { history } ),
		},
	};
};
