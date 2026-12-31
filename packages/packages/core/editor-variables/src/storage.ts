export type TVariable = {
	type: string;
	label: string;
	value: string;
	order?: number;
	deleted?: boolean;
	deleted_at?: string;
	sync_to_v3?: boolean;
};

export type TVariablesList = Record< string, TVariable >;

const STORAGE_KEY = 'elementor-global-variables';
const STORAGE_WATERMARK_KEY = 'elementor-global-variables-watermark';

export const STORAGE_UPDATED_EVENT = 'variables:updated';

export const OP_RW = 'RW';
const OP_RO = 'RO';

export class Storage {
	state: {
		watermark: number;
		variables: TVariablesList;
	};

	private loaded = false;

	notifyChange() {
		window.dispatchEvent( new Event( STORAGE_UPDATED_EVENT ) );
	}

	constructor() {
		this.state = {
			watermark: -1,
			variables: {},
		};
	}

	load() {
		this.state.watermark = parseInt( localStorage.getItem( STORAGE_WATERMARK_KEY ) || '-1' );
		this.state.variables = JSON.parse( localStorage.getItem( STORAGE_KEY ) || '{}' ) as TVariablesList;
		this.loaded = true;
		return this.state.variables;
	}

	/**
	 * Returns the in-memory list and reads localStorage only on first use.
	 * `fill`, `add` and `update` keep the in-memory list in sync, so hot paths
	 * (style transformers, control renders) do not need to parse localStorage again.
	 */
	get(): TVariablesList {
		if ( ! this.loaded ) {
			return this.load();
		}

		return this.state.variables;
	}

	fill( variables: TVariablesList, watermark: number ) {
		this.state.variables = {};
		if ( variables && Object.keys( variables ).length ) {
			this.state.variables = variables;
		}

		this.state.watermark = watermark;
		this.loaded = true;

		localStorage.setItem( STORAGE_WATERMARK_KEY, this.state.watermark.toString() );
		localStorage.setItem( STORAGE_KEY, JSON.stringify( this.state.variables ) );
		this.notifyChange();
	}

	add( id: string, variable: TVariable ) {
		this.load();
		this.state.variables[ id ] = variable;
		localStorage.setItem( STORAGE_KEY, JSON.stringify( this.state.variables ) );
		this.notifyChange();
	}

	update( id: string, variable: TVariable ) {
		this.load();
		this.state.variables[ id ] = variable;
		localStorage.setItem( STORAGE_KEY, JSON.stringify( this.state.variables ) );
		this.notifyChange();
	}

	watermark( watermark: number ) {
		this.state.watermark = watermark;
		localStorage.setItem( STORAGE_WATERMARK_KEY, this.state.watermark.toString() );
	}

	watermarkDiff( operation: string, newWatermark: number ) {
		const diff = newWatermark - this.state.watermark;

		if ( OP_RW === operation ) {
			return 1 !== diff;
		}

		if ( OP_RO === operation ) {
			return 0 !== diff;
		}

		return false;
	}
}
