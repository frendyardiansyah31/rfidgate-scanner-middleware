/**
* @license
*
* Copyright IBM Corp. 2019, 2026
*
* This source code is licensed under the Apache-2.0 license found in the
* LICENSE file in the root directory of this source tree.
*
* Also refer to the following links for third-party dependencies:
* https://www.npmjs.com/package/@floating-ui/core
* https://www.npmjs.com/package/@floating-ui/dom
* https://www.npmjs.com/package/@floating-ui/utils
* https://www.npmjs.com/package/@ibm/telemetry-js
* https://www.npmjs.com/package/@lit/context
* https://www.npmjs.com/package/@lit/reactive-element
* https://www.npmjs.com/package/lit
* https://www.npmjs.com/package/lit-element
* https://www.npmjs.com/package/lit-html
* https://www.npmjs.com/package/lodash-es
* https://www.npmjs.com/package/tslib
*/
import{n as e,s as t,t as n}from"./decorate-W3i5Af1P.js";import{n as r,t as i}from"./decorators-C34JqmWB.js";import{t as a}from"./query-BCEhJtix.js";import{t as o}from"./icon-loader-Cdz75H8d.js";import{t as s}from"./16-BKjr8umN.js";import{n as c}from"./dropdown-Bx_dF9GN.js";import{t as l}from"./carbon-element-DgPTymXo.js";let u=class extends e{constructor(...e){super(...e),this.disabled=!1,this.highlighted=!1,this.selected=!1,this.size=`md`,this.value=``,this._hasEllipsisApplied=!1,this._nextSiblingRef=null,this._handleMouseEnter=()=>{this.hasAttribute(`disabled`)||this._syncNextSibling(`hovered-next-sibling`,!0)},this._handleMouseLeave=()=>{this._syncNextSibling(`hovered-next-sibling`,!1)}}_getNextItem(){let e=this.nextElementSibling;for(;e;){if(e instanceof HTMLElement&&(e.tagName.toLowerCase()===`cds-dropdown-item`||e.tagName.toLowerCase()===`cds-combo-box-item`))return e;e=e.nextElementSibling}return null}_syncNextSibling(e,t){if(this._nextSiblingRef?.removeAttribute(e),t){let t=this._getNextItem();if(t){t.setAttribute(e,``),this._nextSiblingRef=t;return}}this._nextSiblingRef=null}connectedCallback(){super.connectedCallback(),this.hasAttribute(`role`)||this.setAttribute(`role`,`option`),this.hasAttribute(`id`)||this.setAttribute(`id`,`cds-dropdown-item-${this.constructor.id++}`),this.hasAttribute(`tabindex`)||this.setAttribute(`tabindex`,`-1`),this.addEventListener(`mouseenter`,this._handleMouseEnter),this.addEventListener(`mouseleave`,this._handleMouseLeave)}updated(e){super.updated(e),e.has(`selected`)&&this.setAttribute(`aria-selected`,String(this.selected))}disconnectedCallback(){this.removeEventListener(`mouseenter`,this._handleMouseEnter),this.removeEventListener(`mouseleave`,this._handleMouseLeave),this._syncNextSibling(`hovered-next-sibling`,!1),super.disconnectedCallback()}_handleSlotChange({target:e}){let t=e.assignedNodes().filter(e=>e.nodeType!==Node.TEXT_NODE||e.textContent.trim()),n=this._textContainer;n&&this._hasEllipsisApplied!==!0&&new ResizeObserver(()=>{this._hasEllipsisApplied=n.scrollWidth>n.clientWidth,this._hasEllipsisApplied&&n.setAttribute(`title`,t[0].textContent??``)}).observe(n)}render(){let{selected:e,_handleSlotChange:n}=this;return t`
      <div class="${`cds`}--list-box__menu-item__option" part="menu-item">
        <slot @slotchange=${n}></slot>
        ${e?o(s,{part:`selected-icon`,class:`cds--list-box__menu-item__selected-icon`}):void 0}
      </div>
    `}static{this.id=0}static{this.styles=c}};n([r({type:Boolean,reflect:!0})],u.prototype,`disabled`,void 0),n([r({type:Boolean,reflect:!0})],u.prototype,`highlighted`,void 0),n([r({type:Boolean,reflect:!0})],u.prototype,`selected`,void 0),n([r({reflect:!0})],u.prototype,`size`,void 0),n([r()],u.prototype,`value`,void 0),n([i()],u.prototype,`_hasEllipsisApplied`,void 0),n([a(`.cds--list-box__menu-item__option`)],u.prototype,`_textContainer`,void 0),u=n([l(`cds-dropdown-item`)],u);var d=u;export{d as t};