jest.mock( 'elementor-controls/base-data', () => {
	class ControlBaseDataView {
		static extend( properties ) {
			class ControlView extends ControlBaseDataView {}

			Object.assign( ControlView.prototype, properties );

			return ControlView;
		}
	}

	return ControlBaseDataView;
} );

const ControlCodeEditorItemView = require( 'elementor-controls/code' );

const OLD_CODE = '<p>Old</p>';
const NEW_CODE = '<p>New</p>';

function createAceEditor() {
	const changeListeners = [];
	let content = '';

	const updateContent = ( newContent ) => {
		content = newContent;
		changeListeners.forEach( ( listener ) => listener() );
	};

	return {
		container: {},
		getSession: () => ( { setUseWrapMode: jest.fn() } ),
		getValue: () => content,
		on: ( eventName, listener ) => changeListeners.push( listener ),
		setOptions: jest.fn(),
		setValue: jest.fn( ( newContent ) => {
			updateContent( '' );
			updateContent( newContent );
		} ),
		type: updateContent,
	};
}

function createView( initialValue ) {
	const view = new ControlCodeEditorItemView();
	let savedValue = initialValue;

	view.model = { attributes: { language: 'text' }, get: () => undefined };
	view.ui = { editor: [ {} ] };
	view.getControlValue = () => savedValue;
	view.setValue = jest.fn( ( value ) => {
		savedValue = value;
	} );

	return {
		view,
		changeExternally: ( value ) => {
			savedValue = value;
			view.applySavedValue();
		},
	};
}

describe( 'assets/dev/js/editor/controls/code.js', () => {
	let aceEditor;

	beforeEach( () => {
		aceEditor = createAceEditor();

		global.ace = { edit: () => aceEditor, require: jest.fn() };
		global.elementor = {
			panel: { $el: { on: jest.fn() } },
			settings: { editorPreferences: { model: { get: () => 'light' } } },
		};
		global.jQuery = () => ( { addClass: jest.fn() } );
		global.matchMedia = () => ( { matches: false } );
	} );

	afterEach( () => {
		delete global.ace;
		delete global.elementor;
		delete global.jQuery;
		delete global.matchMedia;
	} );

	it( 'should show an external change without saving it again', () => {
		// Arrange.
		const { view, changeExternally } = createView( OLD_CODE );
		view.onReady();

		// Act.
		changeExternally( NEW_CODE );

		// Assert.
		expect( aceEditor.getValue() ).toBe( NEW_CODE );
		expect( view.getControlValue() ).toBe( NEW_CODE );
		expect( view.setValue ).not.toHaveBeenCalled();
	} );

	it( 'should keep saving typed code after an external change', () => {
		// Arrange.
		const { view, changeExternally } = createView( OLD_CODE );
		view.onReady();
		changeExternally( NEW_CODE );

		// Act.
		aceEditor.type( `${ NEW_CODE }!` );

		// Assert.
		expect( view.setValue ).toHaveBeenCalledTimes( 1 );
		expect( view.setValue ).toHaveBeenCalledWith( `${ NEW_CODE }!` );
	} );

	it( 'should not reset the editor when the value is unchanged', () => {
		// Arrange.
		const { view } = createView( OLD_CODE );
		view.onReady();
		aceEditor.setValue.mockClear();

		// Act.
		view.applySavedValue();

		// Assert.
		expect( aceEditor.setValue ).not.toHaveBeenCalled();
	} );

	it( 'should not fail when the saved value is applied before the editor is ready', () => {
		// Arrange.
		const { view } = createView( OLD_CODE );

		// Act & Assert.
		expect( () => view.applySavedValue() ).not.toThrow();
	} );
} );
