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
import{n as e,s as t,t as n}from"./decorate-W3i5Af1P.js";import{t as r}from"./class-map-BeTJLAA0.js";import{n as i}from"./decorators-C34JqmWB.js";import{n as a}from"./dropdown-Bx_dF9GN.js";import{t as o}from"./carbon-element-DgPTymXo.js";let s=class extends e{constructor(...e){super(...e),this.hideLabel=!1,this.size=`md`}render(){let{hideLabel:e,size:n}=this,i=r({"cds--skeleton":!0,"cds--dropdown":!0,[`cds--list-box--${n}`]:!!n});return t`
      ${e?null:t`<span class="${`cds`}--label ${`cds`}--skeleton"></span>`}
      <div class=${i}></div>
    `}static{this.styles=a}};n([i({type:Boolean,reflect:!0,attribute:`hide-label`})],s.prototype,`hideLabel`,void 0),n([i({reflect:!0})],s.prototype,`size`,void 0),s=n([o(`cds-dropdown-skeleton`)],s);var c=s;export{c as t};