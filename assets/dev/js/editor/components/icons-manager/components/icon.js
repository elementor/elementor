import PropTypes from 'prop-types';
import { Component } from 'react';

export default class Icon extends Component {
	setSelected = () => {
		if ( 'wp-icon' === this.props.data.library ) {
			this.props.setSelectedHandler( { value: this.props.data.value, library: 'wp-icon' } );
			return;
		}

		this.props.setSelectedHandler( { value: this.props.data.displayPrefix + ' ' + this.props.data.selector, library: this.props.library } );
	};
	render = () => {
		const isWpIcon = 'wp-icon' === this.props.data.library;

		return (
			// eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
			<div className={ this.props.containerClass } key={ this.props.keyID } onClick={ this.setSelected } filter={ this.props.data.filter }>
				<div className="elementor-icons-manager__tab__item__content">
					{ isWpIcon ? (
						// Content is sanitized with sanitizeInlineSvg when the collection loads.
						<span className="elementor-icons-manager__tab__item__icon" dangerouslySetInnerHTML={ { __html: this.props.data.content } } />
					) : (
						<i className={ 'elementor-icons-manager__tab__item__icon ' + this.props.className }>
						</i>
					) }
					<div className={ 'elementor-icons-manager__tab__item__name' } title={ this.props.data.name }>{ this.props.data.name }</div>
				</div>
			</div>
		);
	};
}

Icon.propTypes = {
	className: PropTypes.string,
	containerClass: PropTypes.string,
	data: PropTypes.object,
	keyID: PropTypes.string,
	library: PropTypes.string,
	selector: PropTypes.string,
	setSelectedHandler: PropTypes.func,
};
