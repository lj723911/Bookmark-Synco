var background = function() {
  "use strict";var __defProp = Object.defineProperty;
var __typeError = (msg) => {
  throw TypeError(msg);
};
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
var __accessCheck = (obj, member, msg) => member.has(obj) || __typeError("Cannot " + msg);
var __privateGet = (obj, member, getter) => (__accessCheck(obj, member, "read from private field"), getter ? getter.call(obj) : member.get(obj));
var __privateAdd = (obj, member, value) => member.has(obj) ? __typeError("Cannot add the same private member more than once") : member instanceof WeakSet ? member.add(obj) : member.set(obj, value);
var __privateSet = (obj, member, value, setter) => (__accessCheck(obj, member, "write to private field"), setter ? setter.call(obj, value) : member.set(obj, value), value);

  var _a, _b, _timer, _controller, _c, _d;
  function defineBackground(arg) {
    if (arg == null || typeof arg === "function") return { main: arg };
    return arg;
  }
  var _MatchPattern = class {
    constructor(matchPattern) {
      if (matchPattern === "<all_urls>") {
        this.isAllUrls = true;
        this.protocolMatches = [..._MatchPattern.PROTOCOLS];
        this.hostnameMatch = "*";
        this.pathnameMatch = "*";
      } else {
        const groups = /(.*):\/\/(.*?)(\/.*)/.exec(matchPattern);
        if (groups == null)
          throw new InvalidMatchPattern(matchPattern, "Incorrect format");
        const [_, protocol, hostname, pathname] = groups;
        validateProtocol(matchPattern, protocol);
        validateHostname(matchPattern, hostname);
        this.protocolMatches = protocol === "*" ? ["http", "https"] : [protocol];
        this.hostnameMatch = hostname;
        this.pathnameMatch = pathname;
      }
    }
    includes(url) {
      if (this.isAllUrls)
        return true;
      const u = typeof url === "string" ? new URL(url) : url instanceof Location ? new URL(url.href) : url;
      return !!this.protocolMatches.find((protocol) => {
        if (protocol === "http")
          return this.isHttpMatch(u);
        if (protocol === "https")
          return this.isHttpsMatch(u);
        if (protocol === "file")
          return this.isFileMatch(u);
        if (protocol === "ftp")
          return this.isFtpMatch(u);
        if (protocol === "urn")
          return this.isUrnMatch(u);
      });
    }
    isHttpMatch(url) {
      return url.protocol === "http:" && this.isHostPathMatch(url);
    }
    isHttpsMatch(url) {
      return url.protocol === "https:" && this.isHostPathMatch(url);
    }
    isHostPathMatch(url) {
      if (!this.hostnameMatch || !this.pathnameMatch)
        return false;
      const hostnameMatchRegexs = [
        this.convertPatternToRegex(this.hostnameMatch),
        this.convertPatternToRegex(this.hostnameMatch.replace(/^\*\./, ""))
      ];
      const pathnameMatchRegex = this.convertPatternToRegex(this.pathnameMatch);
      return !!hostnameMatchRegexs.find((regex) => regex.test(url.hostname)) && pathnameMatchRegex.test(url.pathname);
    }
    isFileMatch(url) {
      throw Error("Not implemented: file:// pattern matching. Open a PR to add support");
    }
    isFtpMatch(url) {
      throw Error("Not implemented: ftp:// pattern matching. Open a PR to add support");
    }
    isUrnMatch(url) {
      throw Error("Not implemented: urn:// pattern matching. Open a PR to add support");
    }
    convertPatternToRegex(pattern) {
      const escaped = this.escapeForRegex(pattern);
      const starsReplaced = escaped.replace(/\\\*/g, ".*");
      return RegExp(`^${starsReplaced}$`);
    }
    escapeForRegex(string) {
      return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
  };
  var MatchPattern = _MatchPattern;
  MatchPattern.PROTOCOLS = ["http", "https", "file", "ftp", "urn"];
  var InvalidMatchPattern = class extends Error {
    constructor(matchPattern, reason) {
      super(`Invalid match pattern "${matchPattern}": ${reason}`);
    }
  };
  function validateProtocol(matchPattern, protocol) {
    if (!MatchPattern.PROTOCOLS.includes(protocol) && protocol !== "*")
      throw new InvalidMatchPattern(
        matchPattern,
        `${protocol} not a valid protocol (${MatchPattern.PROTOCOLS.join(", ")})`
      );
  }
  function validateHostname(matchPattern, hostname) {
    if (hostname.includes(":"))
      throw new InvalidMatchPattern(matchPattern, `Hostname cannot include a port`);
    if (hostname.includes("*") && hostname.length > 1 && !hostname.startsWith("*."))
      throw new InvalidMatchPattern(
        matchPattern,
        `If using a wildcard (*), it must go at the start of the hostname`
      );
  }
  const browser = (
    // @ts-expect-error
    ((_b = (_a = globalThis.browser) == null ? void 0 : _a.runtime) == null ? void 0 : _b.id) == null ? globalThis.chrome : (
      // @ts-expect-error
      globalThis.browser
    )
  );
  function throttle(delay, callback, options) {
    var _ref = options || {}, _ref$noTrailing = _ref.noTrailing, noTrailing = _ref$noTrailing === void 0 ? false : _ref$noTrailing, _ref$noLeading = _ref.noLeading, noLeading = _ref$noLeading === void 0 ? false : _ref$noLeading, _ref$debounceMode = _ref.debounceMode, debounceMode = _ref$debounceMode === void 0 ? void 0 : _ref$debounceMode;
    var timeoutID;
    var cancelled = false;
    var lastExec = 0;
    function clearExistingTimeout() {
      if (timeoutID) {
        clearTimeout(timeoutID);
      }
    }
    function cancel(options2) {
      var _ref2 = options2 || {}, _ref2$upcomingOnly = _ref2.upcomingOnly, upcomingOnly = _ref2$upcomingOnly === void 0 ? false : _ref2$upcomingOnly;
      clearExistingTimeout();
      cancelled = !upcomingOnly;
    }
    function wrapper() {
      for (var _len = arguments.length, arguments_ = new Array(_len), _key = 0; _key < _len; _key++) {
        arguments_[_key] = arguments[_key];
      }
      var self = this;
      var elapsed = Date.now() - lastExec;
      if (cancelled) {
        return;
      }
      function exec() {
        lastExec = Date.now();
        callback.apply(self, arguments_);
      }
      function clear() {
        timeoutID = void 0;
      }
      if (!noLeading && debounceMode && !timeoutID) {
        exec();
      }
      clearExistingTimeout();
      if (debounceMode === void 0 && elapsed > delay) {
        if (noLeading) {
          lastExec = Date.now();
          if (!noTrailing) {
            timeoutID = setTimeout(debounceMode ? clear : exec, delay);
          }
        } else {
          exec();
        }
      } else if (noTrailing !== true) {
        timeoutID = setTimeout(debounceMode ? clear : exec, debounceMode === void 0 ? delay - elapsed : delay);
      }
    }
    wrapper.cancel = cancel;
    return wrapper;
  }
  function debounce(delay, callback, options) {
    var _ref = {}, _ref$atBegin = _ref.atBegin, atBegin = _ref$atBegin === void 0 ? false : _ref$atBegin;
    return throttle(delay, callback, {
      debounceMode: atBegin !== false
    });
  }
  function NestedProxy(target) {
    return new Proxy(target, {
      get(target2, prop) {
        if (!target2[prop]) {
          return;
        }
        if (typeof target2[prop] !== "function") {
          return new NestedProxy(target2[prop]);
        }
        return (...arguments_) => new Promise((resolve, reject) => {
          target2[prop](...arguments_, (result2) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
            } else {
              resolve(result2);
            }
          });
        });
      }
    });
  }
  const chromeP = globalThis.chrome && new NestedProxy(globalThis.chrome);
  function isCurrentPathname(path) {
    if (!path) {
      return false;
    }
    try {
      const { pathname } = new URL(path, location.origin);
      return pathname === location.pathname;
    } catch {
      return false;
    }
  }
  function getManifest(_version) {
    var _a2, _b2, _c2;
    return (_c2 = (_b2 = (_a2 = globalThis.chrome) == null ? void 0 : _a2.runtime) == null ? void 0 : _b2.getManifest) == null ? void 0 : _c2.call(_b2);
  }
  function once(function_) {
    let result2;
    return () => {
      if (result2 === void 0) {
        result2 = function_();
      }
      return result2;
    };
  }
  const isBackground = () => isBackgroundPage() || isBackgroundWorker();
  const isBackgroundPage = once(() => {
    var _a2, _b2;
    const manifest = getManifest();
    if (!manifest) {
      return false;
    }
    if (isCurrentPathname(manifest.background_page ?? ((_a2 = manifest.background) == null ? void 0 : _a2.page))) {
      return true;
    }
    return Boolean(((_b2 = manifest.background) == null ? void 0 : _b2.scripts) && isCurrentPathname("/_generated_background_page.html"));
  });
  const isBackgroundWorker = once(() => {
    var _a2, _b2;
    return isCurrentPathname((_b2 = (_a2 = getManifest()) == null ? void 0 : _a2.background) == null ? void 0 : _b2.service_worker);
  });
  var _typeof = typeof Symbol === "function" && typeof Symbol.iterator === "symbol" ? function(obj) {
    return typeof obj;
  } : function(obj) {
    return obj && typeof Symbol === "function" && obj.constructor === Symbol && obj !== Symbol.prototype ? "symbol" : typeof obj;
  };
  var classCallCheck = function(instance, Constructor) {
    if (!(instance instanceof Constructor)) {
      throw new TypeError("Cannot call a class as a function");
    }
  };
  var createClass = /* @__PURE__ */ function() {
    function defineProperties(target, props) {
      for (var i = 0; i < props.length; i++) {
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor) descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
      }
    }
    return function(Constructor, protoProps, staticProps) {
      if (protoProps) defineProperties(Constructor.prototype, protoProps);
      if (staticProps) defineProperties(Constructor, staticProps);
      return Constructor;
    };
  }();
  var inherits = function(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
      throw new TypeError("Super expression must either be null or a function, not " + typeof superClass);
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
      constructor: {
        value: subClass,
        enumerable: false,
        writable: true,
        configurable: true
      }
    });
    if (superClass) Object.setPrototypeOf ? Object.setPrototypeOf(subClass, superClass) : subClass.__proto__ = superClass;
  };
  var possibleConstructorReturn = function(self, call) {
    if (!self) {
      throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
    }
    return call && (typeof call === "object" || typeof call === "function") ? call : self;
  };
  var TypeRegistry = function() {
    function TypeRegistry2() {
      var initial = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
      classCallCheck(this, TypeRegistry2);
      this.registeredTypes = initial;
    }
    createClass(TypeRegistry2, [{
      key: "get",
      value: function get(type) {
        if (typeof this.registeredTypes[type] !== "undefined") {
          return this.registeredTypes[type];
        } else {
          return this.registeredTypes["default"];
        }
      }
    }, {
      key: "register",
      value: function register(type, item) {
        if (typeof this.registeredTypes[type] === "undefined") {
          this.registeredTypes[type] = item;
        }
      }
    }, {
      key: "registerDefault",
      value: function registerDefault(item) {
        this.register("default", item);
      }
    }]);
    return TypeRegistry2;
  }();
  var KeyExtractors = function(_TypeRegistry) {
    inherits(KeyExtractors2, _TypeRegistry);
    function KeyExtractors2(options) {
      classCallCheck(this, KeyExtractors2);
      var _this = possibleConstructorReturn(this, (KeyExtractors2.__proto__ || Object.getPrototypeOf(KeyExtractors2)).call(this, options));
      _this.registerDefault(function(el) {
        return el.getAttribute("name") || "";
      });
      return _this;
    }
    return KeyExtractors2;
  }(TypeRegistry);
  var InputReaders = function(_TypeRegistry) {
    inherits(InputReaders2, _TypeRegistry);
    function InputReaders2(options) {
      classCallCheck(this, InputReaders2);
      var _this = possibleConstructorReturn(this, (InputReaders2.__proto__ || Object.getPrototypeOf(InputReaders2)).call(this, options));
      _this.registerDefault(function(el) {
        return el.value;
      });
      _this.register("checkbox", function(el) {
        return el.getAttribute("value") !== null ? el.checked ? el.getAttribute("value") : null : el.checked;
      });
      _this.register("select", function(el) {
        return getSelectValue(el);
      });
      return _this;
    }
    return InputReaders2;
  }(TypeRegistry);
  function getSelectValue(elem) {
    var value, option, i;
    var options = elem.options;
    var index = elem.selectedIndex;
    var one = elem.type === "select-one";
    var values = one ? null : [];
    var max = one ? index + 1 : options.length;
    if (index < 0) {
      i = max;
    } else {
      i = one ? index : 0;
    }
    for (; i < max; i++) {
      option = options[i];
      if ((option.selected || i === index) && // Don't return options that are disabled or in a disabled optgroup
      !option.disabled && !(option.parentNode.disabled && option.parentNode.tagName.toLowerCase() === "optgroup")) {
        value = option.value;
        if (one) {
          return value;
        }
        values.push(value);
      }
    }
    return values;
  }
  var KeyAssignmentValidators = function(_TypeRegistry) {
    inherits(KeyAssignmentValidators2, _TypeRegistry);
    function KeyAssignmentValidators2(options) {
      classCallCheck(this, KeyAssignmentValidators2);
      var _this = possibleConstructorReturn(this, (KeyAssignmentValidators2.__proto__ || Object.getPrototypeOf(KeyAssignmentValidators2)).call(this, options));
      _this.registerDefault(function() {
        return true;
      });
      _this.register("radio", function(el) {
        return el.checked;
      });
      return _this;
    }
    return KeyAssignmentValidators2;
  }(TypeRegistry);
  function keySplitter(key) {
    var matches = key.match(/[^[\]]+/g);
    var lastKey = void 0;
    if (key.length > 1 && key.indexOf("[]") === key.length - 2) {
      lastKey = matches.pop();
      matches.push([lastKey]);
    }
    return matches;
  }
  function getElementType(el) {
    var typeAttr = void 0;
    var tagName = el.tagName;
    var type = tagName;
    if (tagName.toLowerCase() === "input") {
      typeAttr = el.getAttribute("type");
      if (typeAttr) {
        type = typeAttr;
      } else {
        type = "text";
      }
    }
    return type.toLowerCase();
  }
  function getInputElements(element, options) {
    return Array.prototype.filter.call(element.querySelectorAll("input,select,textarea"), function(el) {
      if (el.tagName.toLowerCase() === "input" && (el.type === "submit" || el.type === "reset")) {
        return false;
      }
      var myType = getElementType(el);
      var extractor = options.keyExtractors.get(myType);
      var identifier = extractor(el);
      var foundInInclude = (options.include || []).indexOf(identifier) !== -1;
      var foundInExclude = (options.exclude || []).indexOf(identifier) !== -1;
      var foundInIgnored = false;
      var reject = false;
      if (options.ignoredTypes) {
        var _iteratorNormalCompletion = true;
        var _didIteratorError = false;
        var _iteratorError = void 0;
        try {
          for (var _iterator = options.ignoredTypes[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true) {
            var selector = _step.value;
            if (el.matches(selector)) {
              foundInIgnored = true;
            }
          }
        } catch (err) {
          _didIteratorError = true;
          _iteratorError = err;
        } finally {
          try {
            if (!_iteratorNormalCompletion && _iterator.return) {
              _iterator.return();
            }
          } finally {
            if (_didIteratorError) {
              throw _iteratorError;
            }
          }
        }
      }
      if (foundInInclude) {
        reject = false;
      } else {
        if (options.include) {
          reject = true;
        } else {
          reject = foundInExclude || foundInIgnored;
        }
      }
      return !reject;
    });
  }
  function assignKeyValue(obj, keychain, value) {
    if (!keychain) {
      return obj;
    }
    var key = keychain.shift();
    if (!obj[key]) {
      obj[key] = Array.isArray(key) ? [] : {};
    }
    if (keychain.length === 0) {
      if (!Array.isArray(obj[key])) {
        obj[key] = value;
      } else if (value !== null) {
        obj[key].push(value);
      }
    }
    if (keychain.length > 0) {
      assignKeyValue(obj[key], keychain, value);
    }
    return obj;
  }
  function serialize(element) {
    var options = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
    var data = {};
    options.keySplitter = options.keySplitter || keySplitter;
    options.keyExtractors = new KeyExtractors(options.keyExtractors || {});
    options.inputReaders = new InputReaders(options.inputReaders || {});
    options.keyAssignmentValidators = new KeyAssignmentValidators(options.keyAssignmentValidators || {});
    Array.prototype.forEach.call(getInputElements(element, options), function(el) {
      var type = getElementType(el);
      var keyExtractor = options.keyExtractors.get(type);
      var key = keyExtractor(el);
      var inputReader = options.inputReaders.get(type);
      var value = inputReader(el);
      var validKeyAssignment = options.keyAssignmentValidators.get(type);
      if (validKeyAssignment(el, key, value)) {
        var keychain = options.keySplitter(key);
        data = assignKeyValue(data, keychain, value);
      }
    });
    return data;
  }
  var InputWriters = function(_TypeRegistry) {
    inherits(InputWriters2, _TypeRegistry);
    function InputWriters2(options) {
      classCallCheck(this, InputWriters2);
      var _this = possibleConstructorReturn(this, (InputWriters2.__proto__ || Object.getPrototypeOf(InputWriters2)).call(this, options));
      _this.registerDefault(function(el, value) {
        el.value = value;
      });
      _this.register("checkbox", function(el, value) {
        if (value === null) {
          el.indeterminate = true;
        } else {
          el.checked = Array.isArray(value) ? value.indexOf(el.value) !== -1 : value;
        }
      });
      _this.register("radio", function(el, value) {
        if (value !== void 0) {
          el.checked = el.value === value.toString();
        }
      });
      _this.register("select", setSelectValue);
      return _this;
    }
    return InputWriters2;
  }(TypeRegistry);
  function makeArray(arr) {
    var ret = [];
    if (arr !== null) {
      if (Array.isArray(arr)) {
        ret.push.apply(ret, arr);
      } else {
        ret.push(arr);
      }
    }
    return ret;
  }
  function setSelectValue(elem, value) {
    var optionSet, option;
    var options = elem.options;
    var values = makeArray(value);
    var i = options.length;
    while (i--) {
      option = options[i];
      if (values.indexOf(option.value) > -1) {
        option.setAttribute("selected", true);
        optionSet = true;
      }
    }
    if (!optionSet) {
      elem.selectedIndex = -1;
    }
  }
  function keyJoiner(parentKey, childKey) {
    return parentKey + "[" + childKey + "]";
  }
  function flattenData(data, parentKey) {
    var options = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : {};
    var flatData = {};
    var keyJoiner$$ = options.keyJoiner || keyJoiner;
    for (var keyName in data) {
      if (!data.hasOwnProperty(keyName)) {
        continue;
      }
      var value = data[keyName];
      var hash = {};
      if (parentKey) {
        keyName = keyJoiner$$(parentKey, keyName);
      }
      if (Array.isArray(value)) {
        hash[keyName + "[]"] = value;
        hash[keyName] = value;
      } else if ((typeof value === "undefined" ? "undefined" : _typeof(value)) === "object") {
        hash = flattenData(value, keyName, options);
      } else {
        hash[keyName] = value;
      }
      Object.assign(flatData, hash);
    }
    return flatData;
  }
  function deserialize(form, data) {
    var options = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : {};
    var flattenedData = flattenData(data, null, options);
    options.keyExtractors = new KeyExtractors(options.keyExtractors || {});
    options.inputWriters = new InputWriters(options.inputWriters || {});
    Array.prototype.forEach.call(getInputElements(form, options), function(el) {
      var type = getElementType(el);
      var keyExtractor = options.keyExtractors.get(type);
      var key = keyExtractor(el);
      var inputWriter = options.inputWriters.get(type);
      var value = flattenedData[key];
      inputWriter(el, value);
    });
  }
  function getDefaultExportFromCjs(x) {
    return x && x.__esModule && Object.prototype.hasOwnProperty.call(x, "default") ? x["default"] : x;
  }
  var lzString = { exports: {} };
  lzString.exports;
  var hasRequiredLzString;
  function requireLzString() {
    if (hasRequiredLzString) return lzString.exports;
    hasRequiredLzString = 1;
    (function(module) {
      var LZString2 = function() {
        var f = String.fromCharCode;
        var keyStrBase64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
        var keyStrUriSafe = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$";
        var baseReverseDic = {};
        function getBaseValue(alphabet, character) {
          if (!baseReverseDic[alphabet]) {
            baseReverseDic[alphabet] = {};
            for (var i = 0; i < alphabet.length; i++) {
              baseReverseDic[alphabet][alphabet.charAt(i)] = i;
            }
          }
          return baseReverseDic[alphabet][character];
        }
        var LZString3 = {
          compressToBase64: function(input) {
            if (input == null) return "";
            var res = LZString3._compress(input, 6, function(a) {
              return keyStrBase64.charAt(a);
            });
            switch (res.length % 4) {
              // To produce valid Base64
              default:
              // When could this happen ?
              case 0:
                return res;
              case 1:
                return res + "===";
              case 2:
                return res + "==";
              case 3:
                return res + "=";
            }
          },
          decompressFromBase64: function(input) {
            if (input == null) return "";
            if (input == "") return null;
            return LZString3._decompress(input.length, 32, function(index) {
              return getBaseValue(keyStrBase64, input.charAt(index));
            });
          },
          compressToUTF16: function(input) {
            if (input == null) return "";
            return LZString3._compress(input, 15, function(a) {
              return f(a + 32);
            }) + " ";
          },
          decompressFromUTF16: function(compressed) {
            if (compressed == null) return "";
            if (compressed == "") return null;
            return LZString3._decompress(compressed.length, 16384, function(index) {
              return compressed.charCodeAt(index) - 32;
            });
          },
          //compress into uint8array (UCS-2 big endian format)
          compressToUint8Array: function(uncompressed) {
            var compressed = LZString3.compress(uncompressed);
            var buf = new Uint8Array(compressed.length * 2);
            for (var i = 0, TotalLen = compressed.length; i < TotalLen; i++) {
              var current_value = compressed.charCodeAt(i);
              buf[i * 2] = current_value >>> 8;
              buf[i * 2 + 1] = current_value % 256;
            }
            return buf;
          },
          //decompress from uint8array (UCS-2 big endian format)
          decompressFromUint8Array: function(compressed) {
            if (compressed === null || compressed === void 0) {
              return LZString3.decompress(compressed);
            } else {
              var buf = new Array(compressed.length / 2);
              for (var i = 0, TotalLen = buf.length; i < TotalLen; i++) {
                buf[i] = compressed[i * 2] * 256 + compressed[i * 2 + 1];
              }
              var result2 = [];
              buf.forEach(function(c) {
                result2.push(f(c));
              });
              return LZString3.decompress(result2.join(""));
            }
          },
          //compress into a string that is already URI encoded
          compressToEncodedURIComponent: function(input) {
            if (input == null) return "";
            return LZString3._compress(input, 6, function(a) {
              return keyStrUriSafe.charAt(a);
            });
          },
          //decompress from an output of compressToEncodedURIComponent
          decompressFromEncodedURIComponent: function(input) {
            if (input == null) return "";
            if (input == "") return null;
            input = input.replace(/ /g, "+");
            return LZString3._decompress(input.length, 32, function(index) {
              return getBaseValue(keyStrUriSafe, input.charAt(index));
            });
          },
          compress: function(uncompressed) {
            return LZString3._compress(uncompressed, 16, function(a) {
              return f(a);
            });
          },
          _compress: function(uncompressed, bitsPerChar, getCharFromInt) {
            if (uncompressed == null) return "";
            var i, value, context_dictionary = {}, context_dictionaryToCreate = {}, context_c = "", context_wc = "", context_w = "", context_enlargeIn = 2, context_dictSize = 3, context_numBits = 2, context_data = [], context_data_val = 0, context_data_position = 0, ii;
            for (ii = 0; ii < uncompressed.length; ii += 1) {
              context_c = uncompressed.charAt(ii);
              if (!Object.prototype.hasOwnProperty.call(context_dictionary, context_c)) {
                context_dictionary[context_c] = context_dictSize++;
                context_dictionaryToCreate[context_c] = true;
              }
              context_wc = context_w + context_c;
              if (Object.prototype.hasOwnProperty.call(context_dictionary, context_wc)) {
                context_w = context_wc;
              } else {
                if (Object.prototype.hasOwnProperty.call(context_dictionaryToCreate, context_w)) {
                  if (context_w.charCodeAt(0) < 256) {
                    for (i = 0; i < context_numBits; i++) {
                      context_data_val = context_data_val << 1;
                      if (context_data_position == bitsPerChar - 1) {
                        context_data_position = 0;
                        context_data.push(getCharFromInt(context_data_val));
                        context_data_val = 0;
                      } else {
                        context_data_position++;
                      }
                    }
                    value = context_w.charCodeAt(0);
                    for (i = 0; i < 8; i++) {
                      context_data_val = context_data_val << 1 | value & 1;
                      if (context_data_position == bitsPerChar - 1) {
                        context_data_position = 0;
                        context_data.push(getCharFromInt(context_data_val));
                        context_data_val = 0;
                      } else {
                        context_data_position++;
                      }
                      value = value >> 1;
                    }
                  } else {
                    value = 1;
                    for (i = 0; i < context_numBits; i++) {
                      context_data_val = context_data_val << 1 | value;
                      if (context_data_position == bitsPerChar - 1) {
                        context_data_position = 0;
                        context_data.push(getCharFromInt(context_data_val));
                        context_data_val = 0;
                      } else {
                        context_data_position++;
                      }
                      value = 0;
                    }
                    value = context_w.charCodeAt(0);
                    for (i = 0; i < 16; i++) {
                      context_data_val = context_data_val << 1 | value & 1;
                      if (context_data_position == bitsPerChar - 1) {
                        context_data_position = 0;
                        context_data.push(getCharFromInt(context_data_val));
                        context_data_val = 0;
                      } else {
                        context_data_position++;
                      }
                      value = value >> 1;
                    }
                  }
                  context_enlargeIn--;
                  if (context_enlargeIn == 0) {
                    context_enlargeIn = Math.pow(2, context_numBits);
                    context_numBits++;
                  }
                  delete context_dictionaryToCreate[context_w];
                } else {
                  value = context_dictionary[context_w];
                  for (i = 0; i < context_numBits; i++) {
                    context_data_val = context_data_val << 1 | value & 1;
                    if (context_data_position == bitsPerChar - 1) {
                      context_data_position = 0;
                      context_data.push(getCharFromInt(context_data_val));
                      context_data_val = 0;
                    } else {
                      context_data_position++;
                    }
                    value = value >> 1;
                  }
                }
                context_enlargeIn--;
                if (context_enlargeIn == 0) {
                  context_enlargeIn = Math.pow(2, context_numBits);
                  context_numBits++;
                }
                context_dictionary[context_wc] = context_dictSize++;
                context_w = String(context_c);
              }
            }
            if (context_w !== "") {
              if (Object.prototype.hasOwnProperty.call(context_dictionaryToCreate, context_w)) {
                if (context_w.charCodeAt(0) < 256) {
                  for (i = 0; i < context_numBits; i++) {
                    context_data_val = context_data_val << 1;
                    if (context_data_position == bitsPerChar - 1) {
                      context_data_position = 0;
                      context_data.push(getCharFromInt(context_data_val));
                      context_data_val = 0;
                    } else {
                      context_data_position++;
                    }
                  }
                  value = context_w.charCodeAt(0);
                  for (i = 0; i < 8; i++) {
                    context_data_val = context_data_val << 1 | value & 1;
                    if (context_data_position == bitsPerChar - 1) {
                      context_data_position = 0;
                      context_data.push(getCharFromInt(context_data_val));
                      context_data_val = 0;
                    } else {
                      context_data_position++;
                    }
                    value = value >> 1;
                  }
                } else {
                  value = 1;
                  for (i = 0; i < context_numBits; i++) {
                    context_data_val = context_data_val << 1 | value;
                    if (context_data_position == bitsPerChar - 1) {
                      context_data_position = 0;
                      context_data.push(getCharFromInt(context_data_val));
                      context_data_val = 0;
                    } else {
                      context_data_position++;
                    }
                    value = 0;
                  }
                  value = context_w.charCodeAt(0);
                  for (i = 0; i < 16; i++) {
                    context_data_val = context_data_val << 1 | value & 1;
                    if (context_data_position == bitsPerChar - 1) {
                      context_data_position = 0;
                      context_data.push(getCharFromInt(context_data_val));
                      context_data_val = 0;
                    } else {
                      context_data_position++;
                    }
                    value = value >> 1;
                  }
                }
                context_enlargeIn--;
                if (context_enlargeIn == 0) {
                  context_enlargeIn = Math.pow(2, context_numBits);
                  context_numBits++;
                }
                delete context_dictionaryToCreate[context_w];
              } else {
                value = context_dictionary[context_w];
                for (i = 0; i < context_numBits; i++) {
                  context_data_val = context_data_val << 1 | value & 1;
                  if (context_data_position == bitsPerChar - 1) {
                    context_data_position = 0;
                    context_data.push(getCharFromInt(context_data_val));
                    context_data_val = 0;
                  } else {
                    context_data_position++;
                  }
                  value = value >> 1;
                }
              }
              context_enlargeIn--;
              if (context_enlargeIn == 0) {
                context_enlargeIn = Math.pow(2, context_numBits);
                context_numBits++;
              }
            }
            value = 2;
            for (i = 0; i < context_numBits; i++) {
              context_data_val = context_data_val << 1 | value & 1;
              if (context_data_position == bitsPerChar - 1) {
                context_data_position = 0;
                context_data.push(getCharFromInt(context_data_val));
                context_data_val = 0;
              } else {
                context_data_position++;
              }
              value = value >> 1;
            }
            while (true) {
              context_data_val = context_data_val << 1;
              if (context_data_position == bitsPerChar - 1) {
                context_data.push(getCharFromInt(context_data_val));
                break;
              } else context_data_position++;
            }
            return context_data.join("");
          },
          decompress: function(compressed) {
            if (compressed == null) return "";
            if (compressed == "") return null;
            return LZString3._decompress(compressed.length, 32768, function(index) {
              return compressed.charCodeAt(index);
            });
          },
          _decompress: function(length, resetValue, getNextValue) {
            var dictionary = [], enlargeIn = 4, dictSize = 4, numBits = 3, entry = "", result2 = [], i, w, bits, resb, maxpower, power, c, data = { val: getNextValue(0), position: resetValue, index: 1 };
            for (i = 0; i < 3; i += 1) {
              dictionary[i] = i;
            }
            bits = 0;
            maxpower = Math.pow(2, 2);
            power = 1;
            while (power != maxpower) {
              resb = data.val & data.position;
              data.position >>= 1;
              if (data.position == 0) {
                data.position = resetValue;
                data.val = getNextValue(data.index++);
              }
              bits |= (resb > 0 ? 1 : 0) * power;
              power <<= 1;
            }
            switch (bits) {
              case 0:
                bits = 0;
                maxpower = Math.pow(2, 8);
                power = 1;
                while (power != maxpower) {
                  resb = data.val & data.position;
                  data.position >>= 1;
                  if (data.position == 0) {
                    data.position = resetValue;
                    data.val = getNextValue(data.index++);
                  }
                  bits |= (resb > 0 ? 1 : 0) * power;
                  power <<= 1;
                }
                c = f(bits);
                break;
              case 1:
                bits = 0;
                maxpower = Math.pow(2, 16);
                power = 1;
                while (power != maxpower) {
                  resb = data.val & data.position;
                  data.position >>= 1;
                  if (data.position == 0) {
                    data.position = resetValue;
                    data.val = getNextValue(data.index++);
                  }
                  bits |= (resb > 0 ? 1 : 0) * power;
                  power <<= 1;
                }
                c = f(bits);
                break;
              case 2:
                return "";
            }
            dictionary[3] = c;
            w = c;
            result2.push(c);
            while (true) {
              if (data.index > length) {
                return "";
              }
              bits = 0;
              maxpower = Math.pow(2, numBits);
              power = 1;
              while (power != maxpower) {
                resb = data.val & data.position;
                data.position >>= 1;
                if (data.position == 0) {
                  data.position = resetValue;
                  data.val = getNextValue(data.index++);
                }
                bits |= (resb > 0 ? 1 : 0) * power;
                power <<= 1;
              }
              switch (c = bits) {
                case 0:
                  bits = 0;
                  maxpower = Math.pow(2, 8);
                  power = 1;
                  while (power != maxpower) {
                    resb = data.val & data.position;
                    data.position >>= 1;
                    if (data.position == 0) {
                      data.position = resetValue;
                      data.val = getNextValue(data.index++);
                    }
                    bits |= (resb > 0 ? 1 : 0) * power;
                    power <<= 1;
                  }
                  dictionary[dictSize++] = f(bits);
                  c = dictSize - 1;
                  enlargeIn--;
                  break;
                case 1:
                  bits = 0;
                  maxpower = Math.pow(2, 16);
                  power = 1;
                  while (power != maxpower) {
                    resb = data.val & data.position;
                    data.position >>= 1;
                    if (data.position == 0) {
                      data.position = resetValue;
                      data.val = getNextValue(data.index++);
                    }
                    bits |= (resb > 0 ? 1 : 0) * power;
                    power <<= 1;
                  }
                  dictionary[dictSize++] = f(bits);
                  c = dictSize - 1;
                  enlargeIn--;
                  break;
                case 2:
                  return result2.join("");
              }
              if (enlargeIn == 0) {
                enlargeIn = Math.pow(2, numBits);
                numBits++;
              }
              if (dictionary[c]) {
                entry = dictionary[c];
              } else {
                if (c === dictSize) {
                  entry = w + w.charAt(0);
                } else {
                  return null;
                }
              }
              result2.push(entry);
              dictionary[dictSize++] = w + entry.charAt(0);
              enlargeIn--;
              w = entry;
              if (enlargeIn == 0) {
                enlargeIn = Math.pow(2, numBits);
                numBits++;
              }
            }
          }
        };
        return LZString3;
      }();
      if (module != null) {
        module.exports = LZString2;
      } else if (typeof angular !== "undefined" && angular != null) {
        angular.module("LZString", []).factory("LZString", function() {
          return LZString2;
        });
      }
    })(lzString);
    return lzString.exports;
  }
  var lzStringExports = requireLzString();
  const LZString = /* @__PURE__ */ getDefaultExportFromCjs(lzStringExports);
  class OnContextInvalidated {
    constructor() {
      __privateAdd(this, _timer);
      __privateAdd(this, _controller, new AbortController());
    }
    // Calling this will start the polling
    get signal() {
      if (__privateGet(this, _timer)) {
        return __privateGet(this, _controller).signal;
      }
      __privateSet(this, _timer, setInterval(() => {
        if (wasContextInvalidated()) {
          __privateGet(this, _controller).abort();
          clearInterval(__privateGet(this, _timer));
        }
      }, 200));
      return __privateGet(this, _controller).signal;
    }
    get promise() {
      return new Promise((resolve) => {
        this.addListener(resolve);
      });
    }
    /**
     *
     * @param callback         The function to call when the context is invalidated
     * @param options.signal   The signal to remove the listener, like with the regular `addEventListener()`
     */
    addListener(callback, { signal } = {}) {
      if (this.signal.aborted && !(signal == null ? void 0 : signal.aborted)) {
        setTimeout(callback, 0);
        return;
      }
      this.signal.addEventListener("abort", callback, { once: true, signal });
    }
  }
  _timer = new WeakMap();
  _controller = new WeakMap();
  const onContextInvalidated = new OnContextInvalidated();
  const wasContextInvalidated = () => {
    var _a2;
    return !((_a2 = chrome.runtime) == null ? void 0 : _a2.id);
  };
  new EventTarget();
  ((_c = globalThis.browser) == null ? void 0 : _c.storage) ?? ((_d = globalThis.chrome) == null ? void 0 : _d.storage);
  async function runner() {
    {
      return;
    }
  }
  setTimeout(runner, 2);
  const objectToString = Object.prototype.toString;
  const uint8ArrayStringified = "[object Uint8Array]";
  function isType(value, typeConstructor, typeStringified) {
    if (!value) {
      return false;
    }
    if (value.constructor === typeConstructor) {
      return true;
    }
    return objectToString.call(value) === typeStringified;
  }
  function isUint8Array(value) {
    return isType(value, Uint8Array, uint8ArrayStringified);
  }
  function assertUint8Array(value) {
    if (!isUint8Array(value)) {
      throw new TypeError(`Expected \`Uint8Array\`, got \`${typeof value}\``);
    }
  }
  ({
    utf8: new globalThis.TextDecoder("utf8")
  });
  function assertString(value) {
    if (typeof value !== "string") {
      throw new TypeError(`Expected \`string\`, got \`${typeof value}\``);
    }
  }
  const cachedEncoder = new globalThis.TextEncoder();
  function stringToUint8Array(string) {
    assertString(string);
    return cachedEncoder.encode(string);
  }
  function base64ToBase64Url(base64) {
    return base64.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  }
  const MAX_BLOCK_SIZE = 65535;
  function uint8ArrayToBase64(array, { urlSafe = false } = {}) {
    assertUint8Array(array);
    let base64;
    if (array.length < MAX_BLOCK_SIZE) {
      base64 = globalThis.btoa(String.fromCodePoint.apply(this, array));
    } else {
      base64 = "";
      for (const value of array) {
        base64 += String.fromCodePoint(value);
      }
      base64 = globalThis.btoa(base64);
    }
    return urlSafe ? base64ToBase64Url(base64) : base64;
  }
  function stringToBase64(string, { urlSafe = false } = {}) {
    assertString(string);
    return uint8ArrayToBase64(stringToUint8Array(string), { urlSafe });
  }
  Array.from({ length: 256 }, (_, index) => index.toString(16).padStart(2, "0"));
  const filePickerOptions = {
    types: [
      {
        accept: {
          // eslint-disable-next-line @typescript-eslint/naming-convention
          "application/json": ".json"
        }
      }
    ]
  };
  const isModern = typeof showOpenFilePicker === "function";
  async function loadFileOld() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    const eventPromise = new Promise((resolve) => {
      input.addEventListener("change", resolve, { once: true });
    });
    input.click();
    const event = await eventPromise;
    const file = event.target.files[0];
    if (!file) {
      throw new Error("No file selected");
    }
    return file.text();
  }
  async function saveFileOld(text, suggestedName) {
    const url = `data:application/json;base64,${stringToBase64(text)}`;
    const link = document.createElement("a");
    link.download = suggestedName;
    link.href = url;
    link.click();
  }
  async function loadFileModern() {
    const [fileHandle] = await showOpenFilePicker(filePickerOptions);
    const file = await fileHandle.getFile();
    return file.text();
  }
  async function saveFileModern(text, suggestedName) {
    const fileHandle = await showSaveFilePicker({
      ...filePickerOptions,
      suggestedName
    });
    const writable = await fileHandle.createWritable();
    await writable.write(text);
    await writable.close();
  }
  const loadFile = isModern ? loadFileModern : loadFileOld;
  const saveFile = isModern ? saveFileModern : saveFileOld;
  const { compressToEncodedURIComponent, decompressFromEncodedURIComponent } = LZString;
  function alertAndThrow(message) {
    alert(message);
    throw new Error(message);
  }
  async function shouldRunMigrations() {
    var _a2;
    const self = await ((_a2 = chromeP.management) == null ? void 0 : _a2.getSelf());
    if ((self == null ? void 0 : self.installType) === "development") {
      return true;
    }
    return new Promise((resolve) => {
      chrome.runtime.onInstalled.addListener(() => {
        resolve(true);
      });
      setTimeout(resolve, 500, false);
    });
  }
  class OptionsSync {
    /**
    @constructor Returns an instance linked to the chosen storage.
    @param setup - Configuration for `webext-options-sync`
    */
    constructor({
      // `as` reason: https://github.com/fregante/webext-options-sync/pull/21#issuecomment-500314074
      defaults = {},
      storageName = "options",
      migrations = [],
      logging = true,
      storageType = "sync"
    } = {}) {
      __publicField(this, "storageName");
      __publicField(this, "storageType");
      __publicField(this, "defaults");
      __publicField(this, "_form");
      __publicField(this, "_migrations");
      /**
      Opens the browser’s file picker to import options from a previously-saved JSON file
      */
      __publicField(this, "importFromFile", async () => {
        const text = await loadFile();
        let options;
        try {
          options = JSON.parse(text);
        } catch {
          alertAndThrow("The file is not a valid JSON file.");
        }
        if (!(this._jsonIdentityHelper in options)) {
          alertAndThrow("The file selected is not a valid recognized options file.");
        }
        delete options[this._jsonIdentityHelper];
        await this.set(options);
        if (this._form) {
          this._updateForm(this._form, options);
        }
      });
      /**
      Opens the browser’s "save file" dialog to export options to a JSON file
      */
      __publicField(this, "exportToFile", async () => {
        const extension = chrome.runtime.getManifest();
        const text = JSON.stringify({
          [this._jsonIdentityHelper]: extension.name,
          ...await this.getAll()
        }, null, "	");
        await saveFile(text, extension.name + " options.json");
      });
      // eslint-disable-next-line @typescript-eslint/member-ordering -- Needs to be near _handleFormSubmit
      __publicField(this, "_handleFormInput", debounce(300, async ({ target }) => {
        const field = target;
        if (!field.name) {
          return;
        }
        try {
          await this.set(this._parseForm(field.form));
        } catch (error) {
          field.dispatchEvent(new CustomEvent("options-sync:save-error", {
            bubbles: true,
            detail: error
          }));
          throw error;
        }
        field.dispatchEvent(new CustomEvent("options-sync:save-success", {
          bubbles: true
        }));
        field.form.dispatchEvent(new CustomEvent("options-sync:form-synced", {
          bubbles: true
        }));
      }));
      __publicField(this, "_handleStorageChangeOnForm", (changes, areaName) => {
        if (areaName === this.storageType && this.storageName in changes && (!document.hasFocus() || !this._form.contains(document.activeElement))) {
          this._updateForm(this._form, this._decode(changes[this.storageName].newValue));
        }
      });
      this.storageName = storageName;
      this.defaults = defaults;
      this.storageType = storageType;
      if (!logging) {
        this._log = () => {
        };
      }
      this._migrations = this._runMigrations(migrations);
    }
    get storage() {
      return chromeP.storage[this.storageType];
    }
    /**
          Retrieves all the options stored.
    
          @returns Promise that will resolve with **all** the options stored, as an object.
    
          @example
          const optionsStorage = new OptionsSync();
          const options = await optionsStorage.getAll();
          console.log('The user’s options are', options);
          if (options.color) {
              document.body.style.color = color;
          }
          */
    async getAll() {
      await this._migrations;
      return this._getAll();
    }
    /**
          Overrides **all** the options stored with your `options`.
    
          @param newOptions - A map of default options as strings or booleans. The keys will have to match the form fields' `name` attributes.
          */
    async setAll(newOptions) {
      await this._migrations;
      return this._setAll(newOptions);
    }
    /**
          Merges new options with the existing stored options.
    
          @param newOptions - A map of default options as strings or booleans. The keys will have to match the form fields' `name` attributes.
          */
    async set(newOptions) {
      return this.setAll({ ...await this.getAll(), ...newOptions });
    }
    /**
          Any defaults or saved options will be loaded into the `<form>` and any change will automatically be saved to storage
    
          @param selector - The `<form>` that needs to be synchronized or a CSS selector (one element).
          The form fields' `name` attributes will have to match the option names.
          */
    async syncForm(form) {
      var _a2, _b2;
      this.stopSyncForm();
      this._form = form instanceof HTMLFormElement ? form : document.querySelector(form);
      this._form.addEventListener("input", this._handleFormInput);
      this._form.addEventListener("submit", this._handleFormSubmit);
      chrome.storage.onChanged.addListener(this._handleStorageChangeOnForm);
      this._updateForm(this._form, await this.getAll());
      (_a2 = this._form.querySelector(".js-export")) == null ? void 0 : _a2.addEventListener("click", this.exportToFile);
      (_b2 = this._form.querySelector(".js-import")) == null ? void 0 : _b2.addEventListener("click", this.importFromFile);
      onContextInvalidated.addListener(() => {
        location.reload();
      });
    }
    /**
    Removes any listeners added by `syncForm`
    */
    stopSyncForm() {
      var _a2, _b2;
      if (this._form) {
        this._form.removeEventListener("input", this._handleFormInput);
        this._form.removeEventListener("submit", this._handleFormSubmit);
        (_a2 = this._form.querySelector(".js-export")) == null ? void 0 : _a2.removeEventListener("click", this.exportToFile);
        (_b2 = this._form.querySelector(".js-import")) == null ? void 0 : _b2.removeEventListener("click", this.importFromFile);
        chrome.storage.onChanged.removeListener(this._handleStorageChangeOnForm);
        delete this._form;
      }
    }
    get _jsonIdentityHelper() {
      return "__webextOptionsSync";
    }
    onChanged(callback, signal) {
      const onChanged = (changes, area) => {
        const data = changes[this.storageName];
        if (data && area === this.storageType) {
          callback(this._decode(data.newValue), this._decode(data.oldValue ?? {}));
        }
      };
      chrome.storage.onChanged.addListener(onChanged);
      signal == null ? void 0 : signal.addEventListener("abort", () => {
        chrome.storage.onChanged.removeListener(onChanged);
      });
    }
    _log(method, ...arguments_) {
      console[method](...arguments_);
    }
    async _getAll() {
      const result2 = await this.storage.get(this.storageName);
      return this._decode(result2[this.storageName]);
    }
    async _setAll(newOptions) {
      this._log("log", "Saving options", newOptions);
      await this.storage.set({
        [this.storageName]: this._encode(newOptions)
      });
    }
    _encode(options) {
      const thinnedOptions = { ...options };
      for (const [key, value] of Object.entries(thinnedOptions)) {
        if (this.defaults[key] === value) {
          delete thinnedOptions[key];
        }
      }
      this._log("log", "Without the default values", thinnedOptions);
      return compressToEncodedURIComponent(JSON.stringify(thinnedOptions));
    }
    _decode(options) {
      let decompressed = options;
      if (typeof options === "string") {
        decompressed = JSON.parse(decompressFromEncodedURIComponent(options));
      }
      return { ...this.defaults, ...decompressed };
    }
    async _runMigrations(migrations) {
      if (migrations.length === 0 || !isBackground() || !await shouldRunMigrations()) {
        return;
      }
      const options = await this._getAll();
      const initial = JSON.stringify(options);
      this._log("log", "Found these stored options", { ...options });
      this._log("info", "Will run", migrations.length, migrations.length === 1 ? "migration" : " migrations");
      for (const migrate of migrations) {
        await migrate(options, this.defaults);
      }
      if (initial !== JSON.stringify(options)) {
        await this._setAll(options);
      }
    }
    _handleFormSubmit(event) {
      event.preventDefault();
    }
    _updateForm(form, options) {
      const currentFormState = this._parseForm(form);
      for (const [key, value] of Object.entries(options)) {
        if (currentFormState[key] === value) {
          delete options[key];
        }
      }
      const include = Object.keys(options);
      if (include.length > 0) {
        deserialize(form, options, { include });
      }
    }
    // Parse form into object, except invalid fields
    _parseForm(form) {
      const include = [];
      for (const field of form.querySelectorAll("[name]")) {
        if (field.validity.valid && !field.disabled) {
          include.push(field.name.replace(/\[.*]/, ""));
        }
      }
      return serialize(form, { include });
    }
  }
  __publicField(OptionsSync, "migrations", {
    /**
    Helper method that removes any option that isn't defined in the defaults. It's useful to avoid leaving old options taking up space.
    */
    removeUnused(options, defaults) {
      for (const key of Object.keys(options)) {
        if (!(key in defaults)) {
          delete options[key];
        }
      }
    }
  });
  const _Setting = class _Setting {
    constructor() {
      __publicField(this, "data");
      this.data = {
        useWebDAV: false,
        webDAVUrl: "",
        webDAVUsername: "",
        webDAVPassword: "",
        autoSync: false,
        syncInterval: 10
      };
    }
    static async build() {
      if (!_Setting.sync) {
        _Setting.sync = new OptionsSync({
          defaults: {
            useWebDAV: false,
            useLocal: true,
            webDAVUrl: "",
            webDAVUsername: "",
            webDAVPassword: "",
            localPath: "",
            autoSync: false,
            syncInterval: 10
          },
          migrations: [
            OptionsSync.migrations.removeUnused
          ],
          logging: true
        });
      }
      if (!_Setting.instance) {
        _Setting.instance = new _Setting();
        _Setting.instance.data = await _Setting.sync.getAll();
      }
      return _Setting.instance;
    }
    async save() {
      await _Setting.sync.set(this.data);
    }
    clone() {
      const newSetting = new _Setting();
      newSetting.data = { ...this.data };
      return newSetting;
    }
    get useWebDAV() {
      return this.data.useWebDAV;
    }
    set useWebDAV(value) {
      this.data.useWebDAV = value;
    }
    get webDAVUrl() {
      return this.data.webDAVUrl;
    }
    set webDAVUrl(value) {
      this.data.webDAVUrl = value;
    }
    get webDAVUsername() {
      return this.data.webDAVUsername;
    }
    set webDAVUsername(value) {
      this.data.webDAVUsername = value;
    }
    get webDAVPassword() {
      return this.data.webDAVPassword;
    }
    set webDAVPassword(value) {
      this.data.webDAVPassword = value;
    }
    get autoSync() {
      return this.data.autoSync;
    }
    set autoSync(value) {
      this.data.autoSync = value;
    }
    get syncInterval() {
      return this.data.syncInterval;
    }
    set syncInterval(value) {
      this.data.syncInterval = value;
    }
  };
  __publicField(_Setting, "instance");
  __publicField(_Setting, "sync");
  let Setting = _Setting;
  background;
  const iconLogo = "data:image/png;base64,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";
  class SyncDataInfo {
    constructor() {
      __publicField(this, "browser", "chrome");
      __publicField(this, "version", "1.0.0");
      __publicField(this, "createDate", Date.now());
      __publicField(this, "lastModified", Date.now());
      // 添加最后修改时间，用于冲突检测
      __publicField(this, "syncVersion", 1);
      // 添加同步版本号，每次更新时递增
      __publicField(this, "bookmarks", []);
    }
  }
  var BrowserType = /* @__PURE__ */ ((BrowserType2) => {
    BrowserType2[BrowserType2["FIREFOX"] = 0] = "FIREFOX";
    BrowserType2[BrowserType2["CHROME"] = 1] = "CHROME";
    BrowserType2[BrowserType2["EDGE"] = 2] = "EDGE";
    return BrowserType2;
  })(BrowserType || {});
  var OperType = /* @__PURE__ */ ((OperType2) => {
    OperType2[OperType2["NONE"] = 0] = "NONE";
    OperType2[OperType2["SYNC"] = 1] = "SYNC";
    return OperType2;
  })(OperType || {});
  var RootBookmarksType = /* @__PURE__ */ ((RootBookmarksType2) => {
    RootBookmarksType2["MenuFolder"] = "MenuFolder";
    RootBookmarksType2["ToolbarFolder"] = "ToolbarFolder";
    RootBookmarksType2["UnfiledFolder"] = "UnfiledFolder";
    RootBookmarksType2["MobileFolder"] = "MobileFolder";
    return RootBookmarksType2;
  })(RootBookmarksType || {});
  background;
  class WebDAVService {
    constructor(url, username, password) {
      __publicField(this, "baseUrl");
      __publicField(this, "username");
      __publicField(this, "password");
      __publicField(this, "fileName", "bookmarks.json");
      console.log("=== 初始化 WebDAV 服务 ===");
      if (url) {
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
          url = "https://" + url;
          console.log("URL缺少协议前缀，已自动添加https://");
        }
        this.baseUrl = url.endsWith("/") ? url : url + "/";
      } else {
        this.baseUrl = "";
        console.warn("WebDAV URL为空");
      }
      this.username = username;
      this.password = password;
      console.log("基础 URL:", this.baseUrl);
    }
    getAuthHeaders(contentType) {
      const headers = new Headers();
      const authString = btoa(`${this.username}:${this.password}`);
      headers.append("Authorization", `Basic ${authString}`);
      headers.append("Accept", "*/*");
      if (contentType) {
        headers.append("Content-Type", contentType);
      }
      return headers;
    }
    async request(method, path, body) {
      if (!this.baseUrl) {
        throw new Error("WebDAV URL未设置，请在设置中配置有效的WebDAV服务器地址");
      }
      let url;
      try {
        url = new URL(path, this.baseUrl).toString();
      } catch (error) {
        console.error("URL构造失败:", error);
        throw new Error(`无效的WebDAV URL: ${this.baseUrl}${path}，请确保WebDAV服务器地址格式正确（包含http://或https://前缀）`);
      }
      const contentType = body instanceof ArrayBuffer ? "application/octet-stream" : "application/json";
      const headers = this.getAuthHeaders(contentType);
      if (body) {
        const contentLength = body instanceof ArrayBuffer ? body.byteLength : body.length;
        headers.append("Content-Length", contentLength.toString());
      }
      console.log(`
=== 发送 ${method} 请求 ===`);
      console.log("URL:", url);
      console.log("请求头:", Object.fromEntries(headers.entries()));
      if (body) {
        const contentLength = body instanceof ArrayBuffer ? body.byteLength : body.length;
        console.log("请求体长度:", contentLength);
        if (typeof body === "string") {
          console.log("请求体内容:", body);
        }
      }
      try {
        console.log("开始发送请求...");
        const response = await fetch(url, {
          method,
          headers,
          body,
          mode: "cors",
          credentials: "include"
        });
        console.log("请求已发送，等待响应...");
        console.log("\n=== 收到响应 ===");
        console.log("状态:", response.status, response.statusText);
        console.log("响应头:", Object.fromEntries(response.headers.entries()));
        if (!response.ok && response.status !== 207 && response.status !== 404) {
          const errorText = await response.text();
          console.error("响应内容:", errorText);
          throw new Error(`WebDAV 请求失败: ${response.status} ${response.statusText}
${errorText}`);
        }
        return response;
      } catch (error) {
        console.error("\n=== 请求错误 ===");
        if (error instanceof Error) {
          console.error("错误名称:", error.name);
          console.error("错误信息:", error.message);
          console.error("错误堆栈:", error.stack);
        } else {
          console.error("未知错误:", error);
        }
        throw error;
      }
    }
    async get() {
      try {
        console.log("\n=== 获取文件内容 ===");
        console.log("检查文件:", this.fileName);
        const response = await this.request("GET", this.fileName);
        if (response.status === 404) {
          console.log("文件不存在");
          return null;
        }
        const content = await response.text();
        console.log("获取成功，内容长度:", content.length);
        console.log("文件内容:", content);
        return content;
      } catch (error) {
        console.error("获取文件失败:", error);
        throw error;
      }
    }
    async update(data) {
      try {
        console.log("\n=== 更新文件 ===");
        console.log("目标文件:", this.fileName);
        const content = JSON.stringify(data, null, 2);
        console.log("准备上传的内容:", content);
        await this.request("PUT", this.fileName, content);
        console.log("文件上传成功");
        try {
          const verifyContent = await this.get();
          if (verifyContent) {
            console.log("文件验证成功，内容已正确保存");
          } else {
            console.error("文件验证失败：无法读取上传的文件");
            throw new Error("文件上传后无法验证");
          }
        } catch (error) {
          console.error("文件验证失败:", error);
          throw new Error("文件上传后验证失败");
        }
      } catch (error) {
        console.error("更新文件失败:", error);
        throw error;
      }
    }
    async test() {
      try {
        console.log("\n=== 测试 WebDAV 连接 ===");
        console.log("基础 URL:", this.baseUrl);
        console.log("用户名:", this.username);
        console.log("密码长度:", this.password.length);
        if (!this.baseUrl) {
          console.error("WebDAV URL未设置");
          return false;
        }
        try {
          new URL(this.baseUrl);
        } catch (error) {
          console.error("无效的WebDAV URL格式:", error);
          return false;
        }
        try {
          console.log("\n--- 尝试 PROPFIND 请求 ---");
          const headers = this.getAuthHeaders("application/xml");
          headers.append("Depth", "0");
          console.log("请求头:", Object.fromEntries(headers.entries()));
          const propfindBody = `<?xml version="1.0" encoding="utf-8" ?>
                    <propfind xmlns="DAV:">
                        <prop>
                            <resourcetype/>
                        </prop>
                    </propfind>`;
          console.log("发送请求到:", this.baseUrl);
          console.log("请求体:", propfindBody);
          const response = await fetch(this.baseUrl, {
            method: "PROPFIND",
            headers,
            body: propfindBody,
            mode: "cors",
            credentials: "include"
          });
          console.log("收到响应");
          console.log("状态:", response.status, response.statusText);
          console.log("响应头:", Object.fromEntries(response.headers.entries()));
          const responseText = await response.text();
          console.log("响应内容:", responseText);
          if (response.ok || response.status === 207) {
            console.log("连接测试成功");
            return true;
          }
          console.error("请求失败:", response.status, response.statusText);
          return false;
        } catch (error) {
          console.error("PROPFIND 请求失败:", error);
          if (error instanceof Error) {
            console.error("错误详情:", {
              name: error.name,
              message: error.message,
              stack: error.stack
            });
          }
          return false;
        }
      } catch (error) {
        console.error("\n=== WebDAV 连接测试失败 ===");
        if (error instanceof Error) {
          console.error("错误名称:", error.name);
          console.error("错误信息:", error.message);
          console.error("错误堆栈:", error.stack);
        } else {
          console.error("未知错误:", error);
        }
        return false;
      }
    }
  }
  background;
  class SyncServiceFactory {
    static async create(setting) {
      return new WebDAVService(
        setting.webDAVUrl,
        setting.webDAVUsername,
        setting.webDAVPassword
      );
    }
  }
  background;
  let syncTimerId = null;
  const definition = defineBackground(() => {
    browser.runtime.onInstalled.addListener(async (details) => {
      console.log(`扩展已${details.reason}，版本: ${browser.runtime.getManifest().version}`);
      try {
        console.log("开始初始化远程书签数量...");
        await initRemoteCount();
        console.log("远程书签数量初始化完成");
        console.log("开始初始化自动同步...");
        await initAutoSync();
        console.log("自动同步初始化完成");
        if (details.reason === "install") {
          console.log("首次安装扩展，执行额外初始化...");
          await browser.storage.local.set({
            hasLocalChanges: false,
            syncIncomplete: false
          });
          setTimeout(async () => {
            try {
              console.log("首次安装，延迟执行远程书签检查...");
              await checkRemoteChanges();
            } catch (error) {
              console.error("首次安装远程检查失败:", error);
            }
          }, 3e3);
        }
      } catch (error) {
        console.error("扩展初始化过程中发生错误:", error);
        browser.storage.local.set({
          initError: String(error),
          initErrorTime: Date.now()
        }).catch((e) => console.error("记录初始化错误失败:", e));
        setTimeout(async () => {
          console.log("尝试延迟重新初始化...");
          try {
            await initRemoteCount();
            await initAutoSync();
          } catch (retryError) {
            console.error("延迟重新初始化也失败:", retryError);
          }
        }, 5e3);
      }
    });
    browser.storage.onChanged.addListener((changes, area) => {
      if (area === "sync" || area === "local") {
        console.log("检测到存储变更:", changes);
        if (changes.autoSync || changes.syncInterval) {
          console.log("自动同步设置已变更，正在重新初始化...");
          initAutoSync().catch((e) => console.error("重新初始化自动同步失败:", e));
        }
      }
    });
    let lastSyncData = null;
    let lastSyncTime = 0;
    async function initAutoSync() {
      try {
        console.log("开始初始化自动同步...");
        stopAutoSync();
        const setting = await Setting.build();
        console.log("获取到的设置信息:", {
          autoSync: setting.autoSync,
          syncInterval: setting.syncInterval
        });
        if (setting.autoSync) {
          console.log(`准备启动自动同步，间隔: ${setting.syncInterval}秒`);
          startAutoSync(setting.syncInterval);
        } else {
          console.log("自动同步已禁用，不启动定时器");
        }
        try {
          const data = await browser.storage.local.get("lastSyncTime");
          if (data.lastSyncTime) {
            lastSyncTime = Number(data.lastSyncTime);
            console.log("已恢复最后同步时间:", new Date(lastSyncTime).toLocaleString());
          }
        } catch (e) {
          console.error("恢复同步时间失败:", e);
        }
        try {
          const data = await browser.storage.local.get("lastSyncDataCache");
          if (data.lastSyncDataCache) {
            try {
              lastSyncData = JSON.parse(data.lastSyncDataCache);
              console.log("已恢复同步基准数据:");
              console.log(`- 基准时间: ${(lastSyncData == null ? void 0 : lastSyncData.lastModified) ? new Date(lastSyncData.lastModified).toLocaleString() : "未知"}`);
              console.log(`- 同步版本: ${(lastSyncData == null ? void 0 : lastSyncData.syncVersion) || "未知"}`);
              console.log(`- 浏览器: ${(lastSyncData == null ? void 0 : lastSyncData.browser) || "未知"}`);
            } catch (parseError) {
              console.error("解析缓存的同步基准数据失败:", parseError);
              lastSyncData = null;
            }
          } else {
            console.log("未找到缓存的同步基准数据，将在下次同步时创建");
          }
        } catch (e) {
          console.error("恢复同步基准数据失败:", e);
        }
        console.log("自动同步初始化完成");
      } catch (error) {
        console.error("初始化自动同步失败:", error);
      }
    }
    function startAutoSync(intervalSeconds) {
      try {
        let scheduleNextSync = function() {
          console.log(`安排下一次同步, 预计${safeInterval}秒后执行`);
          try {
            syncTimerId = setTimeout(() => {
              console.log(`执行定时同步检查，当前时间: ${(/* @__PURE__ */ new Date()).toLocaleTimeString()}`);
              browser.storage.local.set({ lastSyncTimerFired: Date.now() }).catch((e) => console.error("记录定时器触发时间失败:", e));
              try {
                console.log("快速更新远程书签计数...");
                (async () => {
                  try {
                    const setting = await Setting.build();
                    const service = await SyncServiceFactory.create(setting);
                    const content = await service.get();
                    if (content) {
                      const syncdata = JSON.parse(content);
                      if (syncdata.bookmarks) {
                        const remoteCount = getBookmarkCount(syncdata.bookmarks);
                        const storedData = await browser.storage.local.get("remoteCount");
                        const storedRemoteCount = storedData.remoteCount || 0;
                        if (remoteCount !== storedRemoteCount) {
                          console.log(`快速更新: 远程书签计数 ${storedRemoteCount} -> ${remoteCount}`);
                          await browser.storage.local.set({ remoteCount });
                          try {
                            browser.runtime.sendMessage({ name: "countsUpdated" });
                          } catch (msgError) {
                          }
                        }
                      }
                    }
                  } catch (e) {
                    console.error("快速更新远程书签计数失败:", e);
                  }
                })();
              } catch (countError) {
                console.error("快速计数更新过程中发生错误:", countError);
              }
              try {
                checkRemoteChanges().then(() => {
                  console.log("同步检查完成，安排下一次检查");
                  scheduleNextSync();
                }).catch((error) => {
                  console.error("同步检查出错，但仍将继续定时:", error);
                  scheduleNextSync();
                });
              } catch (unexpectedError) {
                console.error("执行同步检查过程中发生意外错误:", unexpectedError);
                scheduleNextSync();
              }
            }, intervalMs);
            browser.storage.local.set({
              syncTimerStatus: "active",
              syncTimerCreatedAt: Date.now(),
              syncTimerIntervalMs: intervalMs
            }).catch((e) => console.error("记录定时器状态失败:", e));
            console.log(`定时器已创建，ID类型: ${typeof syncTimerId}`);
          } catch (error) {
            console.error("创建定时器失败:", error);
            browser.storage.local.set({
              syncTimerStatus: "error",
              syncTimerError: String(error)
            }).catch((e) => console.error("记录定时器错误失败:", e));
            console.log("尝试在5秒后重新创建定时器");
            setTimeout(() => {
              console.log("重新尝试创建定时器");
              scheduleNextSync();
            }, 5e3);
          }
        };
        stopAutoSync();
        const safeInterval = Math.max(1, intervalSeconds);
        console.log(`准备启动自动同步，间隔: ${safeInterval}秒`);
        browser.storage.local.set({ actualSyncInterval: safeInterval, syncTimerStatus: "starting" }).catch((e) => console.error("保存实际同步间隔失败:", e));
        const intervalMs = safeInterval * 1e3;
        console.log(`计算后的间隔毫秒数: ${intervalMs}ms`);
        scheduleNextSync();
        console.log("立即执行首次同步检查");
        try {
          checkRemoteChanges().catch((error) => {
            console.error("初始同步检查失败:", error);
          });
        } catch (error) {
          console.error("执行初始同步检查时发生意外错误:", error);
        }
        console.log(`自动同步定时器已创建，间隔: ${safeInterval}秒`);
      } catch (error) {
        console.error("启动自动同步失败:", error);
        browser.storage.local.set({
          syncTimerStatus: "failed",
          startSyncError: String(error)
        }).catch((e) => console.error("记录启动自动同步失败状态失败:", e));
        console.log("尝试在10秒后重新启动自动同步");
        setTimeout(() => {
          console.log("重新尝试启动自动同步");
          startAutoSync(intervalSeconds);
        }, 1e4);
      }
    }
    function stopAutoSync() {
      try {
        console.log("尝试停止自动同步");
        browser.storage.local.set({ syncTimerStatus: "stopping" }).catch((e) => console.error("记录停止定时器状态失败:", e));
        if (syncTimerId) {
          console.log("清除定时器，类型:", typeof syncTimerId);
          try {
            clearTimeout(syncTimerId);
            console.log("定时器已清除");
          } catch (e) {
            console.error("清除定时器失败:", e);
          }
          syncTimerId = null;
        } else {
          console.log("没有活动的定时器需要清除");
        }
        browser.storage.local.set({
          syncTimerStatus: "stopped",
          syncTimerStoppedAt: Date.now()
        }).catch((e) => console.error("记录定时器已停止状态失败:", e));
        console.log("已停止自动同步");
      } catch (error) {
        console.error("停止自动同步失败:", error);
        browser.storage.local.set({
          syncTimerStatus: "stop_error",
          stopSyncError: String(error)
        }).catch((e) => console.error("记录停止自动同步失败状态失败:", e));
      }
    }
    async function checkRemoteChanges() {
      if (curOperType === OperType.SYNC) {
        console.log("正在进行同步操作，跳过远程变化检查");
        return;
      }
      try {
        console.log("检查远程书签变化...");
        const setting = await Setting.build();
        const service = await SyncServiceFactory.create(setting);
        const content = await service.get();
        if (!content) {
          console.log("远程文件不存在，跳过检查");
          return;
        }
        const remoteData = JSON.parse(content);
        if (remoteData.bookmarks) {
          const remoteCount = getBookmarkCount(remoteData.bookmarks);
          console.log(`检测到远程书签数量: ${remoteCount}`);
          const storedData = await browser.storage.local.get("remoteCount");
          const storedRemoteCount = storedData.remoteCount || 0;
          if (remoteCount !== storedRemoteCount) {
            console.log(`更新远程书签计数: ${storedRemoteCount} -> ${remoteCount}`);
            await browser.storage.local.set({ remoteCount });
            try {
              browser.runtime.sendMessage({ name: "countsUpdated" });
              console.log("已发送计数更新通知到所有页面");
            } catch (msgError) {
              console.log("发送计数更新通知失败，可能没有活动的popup页面");
            }
          }
        }
        if (!lastSyncData) {
          lastSyncData = { ...remoteData };
          console.log("首次获取远程数据，保存为基准并执行下载");
          updateLastSyncTime();
          await browser.storage.local.set({ lastSyncDataCache: JSON.stringify(lastSyncData) });
          curOperType = OperType.SYNC;
          try {
            console.log("首次运行，执行书签下载...");
            const downloadResult = await downloadBookmarks();
            console.log(`首次下载结果: ${downloadResult ? "成功" : "失败"}`);
            browser.notifications.create({
              type: "basic",
              iconUrl: iconLogo,
              title: "书签同步",
              message: downloadResult ? "首次同步成功，已下载远程书签" : "首次同步失败，请手动尝试下载"
            });
          } catch (error) {
            console.error("首次下载失败:", error);
            browser.notifications.create({
              type: "basic",
              iconUrl: iconLogo,
              title: "书签同步错误",
              message: `首次同步失败: ${error}`
            });
          } finally {
            curOperType = OperType.NONE;
          }
          return;
        }
        if (remoteData.lastModified > lastSyncData.lastModified) {
          console.log(`检测到远程书签有更新，远程修改时间: ${new Date(remoteData.lastModified).toLocaleString()}，本地基准时间: ${new Date(lastSyncData.lastModified).toLocaleString()}`);
          console.log(`远程数据版本: ${remoteData.syncVersion || "未知"}，本地基准版本: ${lastSyncData.syncVersion || "未知"}`);
          const hasLocalChanges = await browser.storage.local.get("hasLocalChanges").then((result2) => result2.hasLocalChanges === true).catch(() => false);
          console.log(`本地是否有未同步的更改: ${hasLocalChanges}`);
          browser.notifications.create({
            type: "basic",
            iconUrl: iconLogo,
            title: "书签同步",
            message: hasLocalChanges ? "检测到双向更改，正在智能合并..." : "检测到远程书签有更新，正在下载..."
          });
          curOperType = OperType.SYNC;
          try {
            const remoteDataBeforeSync = { ...remoteData };
            console.log("开始处理远程书签变更...");
            if (hasLocalChanges) {
              console.log("检测到本地有未同步更改，执行智能合并...");
              const localBookmarks = await getBookmarks();
              await mergeBookmarks(localBookmarks, remoteData.bookmarks);
              const mergedBookmarks = await getBookmarks();
              const newSyncData = new SyncDataInfo();
              newSyncData.version = browser.runtime.getManifest().version;
              newSyncData.createDate = remoteData.createDate;
              newSyncData.lastModified = Date.now();
              newSyncData.bookmarks = formatBookmarks(mergedBookmarks);
              newSyncData.syncVersion = (remoteData.syncVersion || 0) + 1;
              newSyncData.browser = navigator.userAgent;
              console.log("上传智能合并后的书签...");
              await service.update(newSyncData);
              lastSyncData = { ...newSyncData };
              await browser.storage.local.set({ hasLocalChanges: false });
              console.log("智能合并并上传完成");
              console.log(`已更新基准数据（合并后），基准时间: ${new Date(lastSyncData.lastModified).toLocaleString()}`);
              await browser.storage.local.set({ lastSyncDataCache: JSON.stringify(lastSyncData) });
              console.log("已将同步基准数据保存到本地存储");
              await refreshLocalCount();
              updateLastSyncTime();
              browser.action.setBadgeText({ text: "" });
              browser.notifications.create({
                type: "basic",
                iconUrl: iconLogo,
                title: "书签同步",
                message: "双向书签更改已智能合并"
              });
            } else {
              console.log("本地无未同步更改，直接下载远程书签...");
              let downloadSuccess = false;
              let notificationMessage = "";
              try {
                console.log("使用与手动下载相同的流程执行下载...");
                const downloadResult = await downloadBookmarks();
                console.log(`下载远程书签结果: ${downloadResult ? "成功" : "失败"}`);
                if (downloadResult) {
                  lastSyncData = remoteDataBeforeSync;
                  downloadSuccess = true;
                  notificationMessage = "远程书签已成功下载并更新";
                  console.log("下载成功，已更新同步基准");
                  await browser.storage.local.set({ hasLocalChanges: false });
                  console.log(`已更新基准数据（下载后），基准时间: ${new Date(lastSyncData.lastModified).toLocaleString()}`);
                  await browser.storage.local.set({ lastSyncDataCache: JSON.stringify(lastSyncData) });
                  console.log("已将同步基准数据保存到本地存储");
                  await browser.storage.local.set({ hasLocalChanges: false });
                  const currentBookmarks = await getBookmarks();
                  const currentCount = getBookmarkCount(currentBookmarks);
                  await browser.storage.local.set({ localCount: currentCount });
                  console.log(`强制更新本地书签计数: ${currentCount}`);
                  const remoteCount = getBookmarkCount(remoteData.bookmarks);
                  await browser.storage.local.set({ remoteCount });
                  console.log(`强制更新远程书签计数: ${remoteCount}`);
                  updateLastSyncTime();
                  browser.action.setBadgeText({ text: "" });
                  try {
                    browser.runtime.sendMessage({ name: "countsUpdated" });
                    console.log("已发送计数更新通知");
                  } catch (msgError) {
                    console.log("发送计数更新通知失败，可能没有活动的popup页面");
                  }
                  if (currentCount < remoteCount * 0.9) {
                    console.warn(`警告: 本地书签数量(${currentCount})与远程(${remoteCount})不一致，可能下载不完整`);
                    await browser.storage.local.set({ syncIncomplete: true });
                  } else {
                    await browser.storage.local.set({ syncIncomplete: false });
                  }
                } else {
                  notificationMessage = "自动下载远程书签失败，请稍后重试或手动下载";
                  console.warn("下载失败，未更新同步基准");
                }
              } catch (downloadError) {
                console.error("自动下载过程中发生错误:", downloadError);
                notificationMessage = `自动下载失败: ${downloadError}`;
                console.warn("下载出错，未更新同步基准");
              }
              browser.notifications.create({
                type: "basic",
                iconUrl: iconLogo,
                title: "书签同步",
                message: notificationMessage
              });
            }
          } catch (error) {
            console.error("处理远程书签变更失败:", error);
            browser.notifications.create({
              type: "basic",
              iconUrl: iconLogo,
              title: "书签同步错误",
              message: `同步失败: ${error}`
            });
          } finally {
            curOperType = OperType.NONE;
          }
        } else {
          console.log("远程书签无变化，最后检查时间: " + (/* @__PURE__ */ new Date()).toLocaleString());
        }
      } catch (error) {
        console.error("检查远程书签变化失败:", error);
        browser.notifications.create({
          type: "basic",
          iconUrl: iconLogo,
          title: "书签同步错误",
          message: `检查远程书签失败: ${error}`
        });
      }
    }
    async function autoUploadChanges() {
      if (curOperType === OperType.SYNC) {
        console.log("正在进行同步操作，跳过自动上传");
        return;
      }
      try {
        const setting = await Setting.build();
        if (!setting.autoSync) {
          console.log("自动同步未启用，跳过自动上传");
          return;
        }
        console.log("检测到本地书签变化，准备自动上传");
        browser.notifications.create({
          type: "basic",
          iconUrl: iconLogo,
          title: "书签同步",
          message: "检测到本地书签变化，正在上传..."
        });
        curOperType = OperType.SYNC;
        await uploadBookmarks();
        curOperType = OperType.NONE;
        browser.action.setBadgeText({ text: "" });
        await refreshLocalCount();
        updateLastSyncTime();
        browser.notifications.create({
          type: "basic",
          iconUrl: iconLogo,
          title: "书签同步",
          message: "本地书签已成功上传"
        });
      } catch (error) {
        console.error("自动上传书签失败:", error);
        curOperType = OperType.NONE;
        browser.notifications.create({
          type: "basic",
          iconUrl: iconLogo,
          title: "书签同步错误",
          message: `上传书签失败: ${error}`
        });
      }
    }
    let curOperType = OperType.NONE;
    let curBrowserType = BrowserType.CHROME;
    async function initRemoteCount() {
      try {
        const setting = await Setting.build();
        const service = await SyncServiceFactory.create(setting);
        const content = await service.get();
        if (content) {
          const syncdata = JSON.parse(content);
          if (syncdata.bookmarks) {
            const count = getBookmarkCount(syncdata.bookmarks);
            await browser.storage.local.set({ remoteCount: count });
          }
        }
      } catch (error) {
        console.error("初始化远程书签数量失败:", error);
        await browser.storage.local.set({ remoteCount: 0 });
      }
    }
    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      var _a2;
      const msg = message;
      if (msg.name === "upload") {
        curOperType = OperType.SYNC;
        (async () => {
          try {
            await uploadBookmarks();
            curOperType = OperType.NONE;
            browser.action.setBadgeText({ text: "" });
            await refreshLocalCount();
            sendResponse(true);
          } catch (error) {
            curOperType = OperType.NONE;
            console.error("上传失败:", error);
            sendResponse(false);
          }
        })();
      }
      if (msg.name === "download") {
        curOperType = OperType.SYNC;
        (async () => {
          try {
            await downloadBookmarks();
            curOperType = OperType.NONE;
            browser.action.setBadgeText({ text: "" });
            await refreshLocalCount();
            sendResponse(true);
          } catch (error) {
            curOperType = OperType.NONE;
            console.error("下载失败:", error);
            sendResponse(false);
          }
        })();
      }
      if (msg.name === "setting") {
        browser.runtime.openOptionsPage().then(() => {
          sendResponse(true);
        }).catch(() => {
          sendResponse(false);
        });
      }
      if (msg.name === "getSetting") {
        (async () => {
          try {
            const setting = await Setting.build();
            const result2 = {
              useWebDAV: setting.useWebDAV,
              webDAVUrl: setting.webDAVUrl,
              autoSync: setting.autoSync,
              syncInterval: setting.syncInterval
            };
            try {
              const service = await SyncServiceFactory.create(setting);
              const content = await service.get();
              if (content) {
                const syncdata = JSON.parse(content);
                if (syncdata.bookmarks) {
                  const count = getBookmarkCount(syncdata.bookmarks);
                  await browser.storage.local.set({ remoteCount: count });
                }
              }
            } catch (error) {
              console.error("获取远程书签数量失败:", error);
              await browser.storage.local.set({ remoteCount: 0 });
            }
            sendResponse(result2);
          } catch (error) {
            console.error("获取设置失败:", error);
            sendResponse({});
          }
        })();
      }
      if (msg.name === "updateSetting") {
        (async () => {
          try {
            console.log("收到设置更新消息:", msg.setting);
            const setting = await Setting.build();
            let settingsChanged = false;
            if (msg.setting) {
              if (msg.setting.useWebDAV !== void 0) {
                setting.useWebDAV = msg.setting.useWebDAV;
                settingsChanged = true;
              }
              if (msg.setting.webDAVUrl !== void 0) {
                setting.webDAVUrl = msg.setting.webDAVUrl;
                settingsChanged = true;
              }
              if (msg.setting.webDAVUsername !== void 0) {
                setting.webDAVUsername = msg.setting.webDAVUsername;
                settingsChanged = true;
              }
              if (msg.setting.webDAVPassword !== void 0) {
                setting.webDAVPassword = msg.setting.webDAVPassword;
                settingsChanged = true;
              }
              const autoSyncChanged = msg.setting.autoSync !== void 0 && setting.autoSync !== msg.setting.autoSync;
              const intervalChanged = msg.setting.syncInterval !== void 0 && setting.syncInterval !== msg.setting.syncInterval;
              if (msg.setting.autoSync !== void 0) {
                setting.autoSync = msg.setting.autoSync;
                settingsChanged = true;
              }
              if (msg.setting.syncInterval !== void 0) {
                setting.syncInterval = msg.setting.syncInterval;
                settingsChanged = true;
              }
              if (settingsChanged) {
                console.log("保存设置变更:", {
                  autoSync: setting.autoSync,
                  syncInterval: setting.syncInterval,
                  useWebDAV: setting.useWebDAV,
                  webDAVUrl: setting.webDAVUrl
                });
                await setting.save();
              }
              if (autoSyncChanged || intervalChanged) {
                if (setting.autoSync) {
                  console.log(`自动同步设置已更新: 已启用, 间隔 ${setting.syncInterval} 秒`);
                  stopAutoSync();
                  startAutoSync(setting.syncInterval);
                } else {
                  stopAutoSync();
                  console.log("自动同步设置已更新: 已禁用");
                }
              }
            }
            sendResponse(true);
          } catch (error) {
            console.error("更新设置失败:", error);
            sendResponse(false);
          }
        })();
      }
      if (msg.name === "closeOptionsPage") {
        console.log("收到关闭选项页的消息");
        browser.tabs.query({ url: (_a2 = browser.runtime.getManifest().options_ui) == null ? void 0 : _a2.page }).then((tabs) => {
          if (tabs && tabs.length > 0) {
            console.log("找到选项页标签，正在关闭...");
            tabs.forEach((tab) => {
              if (tab.id) {
                browser.tabs.remove(tab.id).catch((err) => {
                  console.error("关闭选项页标签失败:", err);
                });
              }
            });
          } else {
            console.log("未找到选项页标签");
            browser.windows.getAll().then((windows) => {
              windows.forEach((win) => {
                if (win.type === "popup" && win.id) {
                  browser.windows.remove(win.id).catch((err) => {
                    console.error("关闭弹出窗口失败:", err);
                  });
                }
              });
            }).catch((err) => {
              console.error("获取窗口列表失败:", err);
            });
          }
        }).catch((err) => {
          console.error("查询选项页标签失败:", err);
        });
        sendResponse(true);
      }
      if (msg.name === "testWebDAVConnection") {
        (async () => {
          var _a3;
          try {
            console.log("收到测试WebDAV连接消息:", msg.config);
            if (!msg.config || !msg.config.webDAVUrl || !msg.config.webDAVUsername || !msg.config.webDAVPassword) {
              console.error("测试连接配置信息不完整");
              sendResponse(false);
              return;
            }
            const setting = await Setting.build();
            const testSetting = setting.clone();
            testSetting.webDAVUrl = msg.config.webDAVUrl;
            testSetting.webDAVUsername = msg.config.webDAVUsername;
            testSetting.webDAVPassword = msg.config.webDAVPassword;
            testSetting.useWebDAV = true;
            console.log("创建WebDAV服务进行测试...");
            const service = await SyncServiceFactory.create(testSetting);
            console.log("开始测试连接...");
            const result2 = await ((_a3 = service.test) == null ? void 0 : _a3.call(service));
            console.log("测试结果:", result2);
            sendResponse(result2 || false);
          } catch (error) {
            console.error("测试WebDAV连接失败:", error);
            sendResponse(false);
          }
        })();
      }
      return true;
    });
    browser.bookmarks.onCreated.addListener((id, info) => {
      if (curOperType === OperType.NONE) {
        browser.action.setBadgeText({ text: "!" });
        browser.action.setBadgeBackgroundColor({ color: "#F00" });
        refreshLocalCount();
        browser.storage.local.set({ hasLocalChanges: true }).catch((e) => console.error("标记本地变更失败:", e));
        setTimeout(async () => {
          await autoUploadChanges();
        }, 2e3);
      }
    });
    browser.bookmarks.onChanged.addListener((id, info) => {
      if (curOperType === OperType.NONE) {
        browser.action.setBadgeText({ text: "!" });
        browser.action.setBadgeBackgroundColor({ color: "#F00" });
        browser.storage.local.set({ hasLocalChanges: true }).catch((e) => console.error("标记本地变更失败:", e));
        setTimeout(async () => {
          await autoUploadChanges();
        }, 2e3);
      }
    });
    browser.bookmarks.onMoved.addListener((id, info) => {
      if (curOperType === OperType.NONE) {
        browser.action.setBadgeText({ text: "!" });
        browser.action.setBadgeBackgroundColor({ color: "#F00" });
        browser.storage.local.set({ hasLocalChanges: true }).catch((e) => console.error("标记本地变更失败:", e));
        setTimeout(async () => {
          await autoUploadChanges();
        }, 2e3);
      }
    });
    browser.bookmarks.onRemoved.addListener((id, info) => {
      if (curOperType === OperType.NONE) {
        browser.action.setBadgeText({ text: "!" });
        browser.action.setBadgeBackgroundColor({ color: "#F00" });
        refreshLocalCount();
        browser.storage.local.set({ hasLocalChanges: true }).catch((e) => console.error("标记本地变更失败:", e));
        setTimeout(async () => {
          await autoUploadChanges();
        }, 2e3);
      }
    });
    async function uploadBookmarks() {
      try {
        let setting = await Setting.build();
        const service = await SyncServiceFactory.create(setting);
        console.log("开始上传书签");
        let bookmarks = await getBookmarks();
        let syncdata = new SyncDataInfo();
        syncdata.version = browser.runtime.getManifest().version;
        syncdata.createDate = Date.now();
        const currentTime = Date.now();
        syncdata.lastModified = currentTime;
        console.log(`设置上传数据的修改时间: ${new Date(currentTime).toLocaleString()}`);
        const remoteContent = await service.get();
        if (remoteContent) {
          try {
            const remoteData = JSON.parse(remoteContent);
            if (lastSyncData && remoteData.lastModified > lastSyncData.lastModified) {
              console.log(`检测到可能的冲突，远程数据已更新`);
              console.log(`远程修改时间: ${new Date(remoteData.lastModified).toLocaleString()}`);
              console.log(`本地基准时间: ${new Date(lastSyncData.lastModified).toLocaleString()}`);
              browser.notifications.create({
                type: "basic",
                iconUrl: iconLogo,
                title: "书签同步冲突",
                message: "检测到远程书签已被修改，正在合并变更..."
              });
              console.log("开始智能合并本地和远程变更...");
              const remoteBookmarks = remoteData.bookmarks;
              await mergeBookmarks(bookmarks, remoteBookmarks);
              bookmarks = await getBookmarks();
              syncdata.bookmarks = formatBookmarks(bookmarks);
              syncdata.syncVersion = (remoteData.syncVersion || 0) + 1;
              syncdata.createDate = remoteData.createDate;
              console.log(`冲突合并完成，新版本号: ${syncdata.syncVersion}`);
            } else {
              syncdata.bookmarks = formatBookmarks(bookmarks);
              syncdata.syncVersion = (remoteData.syncVersion || 0) + 1;
              syncdata.createDate = remoteData.createDate;
              console.log(`无冲突，新版本号: ${syncdata.syncVersion}`);
            }
          } catch (error) {
            console.error("解析远程数据失败:", error);
            syncdata.bookmarks = formatBookmarks(bookmarks);
            syncdata.syncVersion = 1;
            console.log("解析远程数据失败，使用本地数据，版本号: 1");
          }
        } else {
          syncdata.bookmarks = formatBookmarks(bookmarks);
          syncdata.syncVersion = 1;
          console.log("远程无数据，直接上传，版本号: 1");
        }
        syncdata.browser = navigator.userAgent;
        console.log("准备更新到远程服务器");
        console.log(`上传数据详情: 版本=${syncdata.syncVersion}, 修改时间=${new Date(syncdata.lastModified).toLocaleString()}`);
        await service.update(syncdata);
        console.log("更新成功");
        lastSyncData = { ...syncdata };
        console.log(`更新同步基准数据: 修改时间=${new Date(lastSyncData.lastModified).toLocaleString()}, 版本=${lastSyncData.syncVersion}`);
        await browser.storage.local.set({ hasLocalChanges: false });
        const count = getBookmarkCount(syncdata.bookmarks);
        await browser.storage.local.set({ remoteCount: count });
        console.log(`更新远程书签计数: ${count}`);
        await browser.storage.local.set({ lastSyncDataCache: JSON.stringify(lastSyncData) });
        return true;
      } catch (error) {
        console.error("上传书签失败:", error);
        throw error;
      }
    }
    async function downloadBookmarks() {
      try {
        let setting = await Setting.build();
        const service = await SyncServiceFactory.create(setting);
        console.log("开始下载书签");
        console.log("从远程服务器获取数据");
        const content = await service.get();
        if (!content) {
          console.error("远程文件不存在，无法下载书签");
          throw new Error("远程文件不存在");
        }
        console.log("解析书签数据");
        let syncdata;
        try {
          syncdata = JSON.parse(content);
          console.log(`远程数据版本: ${syncdata.version}, 同步版本: ${syncdata.syncVersion || "未知"}`);
          console.log(`远程数据修改时间: ${new Date(syncdata.lastModified).toLocaleString()}`);
        } catch (parseError) {
          console.error("解析远程数据失败:", parseError);
          throw new Error(`解析远程数据失败: ${parseError}`);
        }
        if (!syncdata.bookmarks || syncdata.bookmarks.length === 0) {
          console.error("远程书签数据为空，无法应用到本地");
          throw new Error("远程书签数据为空");
        }
        const remoteCount = getBookmarkCount(syncdata.bookmarks);
        console.log(`远程书签数量: ${remoteCount}`);
        const hasLocalChanges = await browser.storage.local.get("hasLocalChanges").then((result2) => result2.hasLocalChanges === true).catch(() => false);
        console.log(`本地是否有未同步的更改: ${hasLocalChanges}`);
        lastSyncData = { ...syncdata };
        await browser.storage.local.set({ lastSyncDataCache: JSON.stringify(lastSyncData) });
        console.log("已更新同步基准数据");
        if (hasLocalChanges) {
          console.log("检测到本地有未同步的更改，执行智能合并而非直接覆盖");
          const localBookmarks = await getBookmarks();
          return await mergeBookmarks(localBookmarks, syncdata.bookmarks);
        } else {
          console.log("没有检测到本地更改，执行标准下载替换");
          console.log("清理本地书签");
          let bookmarks = await getBookmarks();
          const rootFolders = [];
          if (curBrowserType === BrowserType.CHROME) {
            rootFolders.push("1", "2", "3");
          } else {
            rootFolders.push("toolbar_____", "menu________", "unfiled_____", "mobile______");
          }
          console.log(`当前浏览器类型: ${curBrowserType === BrowserType.CHROME ? "Chrome" : "Firefox"}`);
          console.log(`将尝试清除根文件夹: ${rootFolders.join(", ")}`);
          const validRootFolders = [];
          for (const rootId of rootFolders) {
            try {
              const folder = await browser.bookmarks.get(rootId);
              if (folder && folder.length > 0) {
                validRootFolders.push(rootId);
                console.log(`根文件夹 ${rootId} 验证存在`);
              } else {
                console.log(`根文件夹 ${rootId} 不存在，将跳过`);
              }
            } catch (error) {
              console.log(`获取根文件夹 ${rootId} 失败，将跳过: ${error}`);
            }
          }
          console.log(`实际有效的根文件夹: ${validRootFolders.join(", ")}`);
          let deleteErrors = 0;
          for (const rootId of validRootFolders) {
            try {
              console.log(`开始清除根文件夹 ${rootId} 下的内容...`);
              const children = await browser.bookmarks.getChildren(rootId);
              if (children.length === 0) {
                console.log(`根文件夹 ${rootId} 下没有子项，无需清除`);
                continue;
              }
              for (const child of children) {
                try {
                  await browser.bookmarks.removeTree(child.id);
                  console.log(`已删除: ${child.title} (ID: ${child.id})`);
                } catch (removeError) {
                  console.error(`无法删除 ${child.title} (ID: ${child.id}):`, removeError);
                  deleteErrors++;
                }
                await new Promise((resolve) => setTimeout(resolve, 10));
              }
              console.log(`根文件夹 ${rootId} 清除完成`);
            } catch (rootError) {
              console.error(`处理根文件夹 ${rootId} 时出错:`, rootError);
              deleteErrors++;
            }
          }
          if (deleteErrors > 0) {
            console.warn(`删除书签过程中发生 ${deleteErrors} 个错误，这可能会影响新书签的创建`);
          }
          const checkAfterDelete = async () => {
            let empty = true;
            for (const rootId of validRootFolders) {
              try {
                const remaining = await browser.bookmarks.getChildren(rootId);
                if (remaining.length > 0) {
                  console.warn(`警告: 根文件夹 ${rootId} 删除后仍有 ${remaining.length} 个子项`);
                  empty = false;
                }
              } catch (checkError) {
                console.error(`检查根文件夹 ${rootId} 时出错:`, checkError);
              }
            }
            return empty;
          };
          const isClean = await checkAfterDelete();
          if (!isClean) {
            console.warn("警告: 部分根文件夹未能完全清空，这可能导致同步不完全");
            console.log("尝试第二次清除根文件夹内容...");
            for (const rootId of validRootFolders) {
              try {
                const remaining = await browser.bookmarks.getChildren(rootId);
                for (const child of remaining) {
                  try {
                    await browser.bookmarks.removeTree(child.id);
                    console.log(`第二次尝试删除: ${child.title}`);
                  } catch (retryError) {
                    console.error(`第二次尝试删除失败: ${child.title}`, retryError);
                  }
                  await new Promise((resolve) => setTimeout(resolve, 50));
                }
              } catch (retryRootError) {
                console.error(`第二次清除根文件夹 ${rootId} 失败:`, retryRootError);
              }
            }
          }
          console.log("创建新书签");
          try {
            console.log("开始创建书签树...");
            await createBookmarkTree(syncdata.bookmarks);
            console.log("书签树创建成功");
            const newBookmarks = await getBookmarks();
            const newCount = getBookmarkCount(newBookmarks);
            console.log(`验证: 创建后的书签数量为 ${newCount}，期望数量为 ${remoteCount}`);
            if (newCount < remoteCount * 0.8) {
              console.warn(`书签创建不完整: 只有 ${newCount}/${remoteCount} 个书签被创建，但将继续执行`);
              if (newCount < remoteCount * 0.5) {
                console.log("尝试第二次创建书签...");
                await createBookmarkTree(syncdata.bookmarks);
                const finalBookmarks = await getBookmarks();
                const finalCount = getBookmarkCount(finalBookmarks);
                console.log(`第二次创建后: 书签数量为 ${finalCount}，期望数量为 ${remoteCount}`);
                if (finalCount < remoteCount * 0.9) {
                  console.warn(`警告: 即使在第二次尝试后，书签创建仍不完整 (${finalCount}/${remoteCount})`);
                  await browser.storage.local.set({ syncIncomplete: true });
                } else {
                  await browser.storage.local.set({ syncIncomplete: false });
                }
              }
            } else {
              await browser.storage.local.set({ syncIncomplete: false });
            }
          } catch (createError) {
            console.error("创建书签树失败:", createError);
            await browser.storage.local.set({ syncIncomplete: true, lastSyncError: String(createError) });
            throw new Error(`创建书签树失败: ${createError}`);
          }
        }
        await browser.storage.local.set({ hasLocalChanges: false });
        await browser.storage.local.set({ remoteCount });
        console.log(`下载完成，书签数量: ${remoteCount}`);
        const finalLocalBookmarks = await getBookmarks();
        const finalLocalCount = getBookmarkCount(finalLocalBookmarks);
        await browser.storage.local.set({ localCount: finalLocalCount });
        console.log(`最终本地书签数量: ${finalLocalCount}`);
        if (lastSyncData) {
          console.log(`确认同步基准数据，基准时间: ${new Date(lastSyncData.lastModified).toLocaleString()}`);
          await browser.storage.local.set({ lastSyncDataCache: JSON.stringify(lastSyncData) });
        }
        updateLastSyncTime();
        await browser.storage.local.set({ syncIncomplete: false });
        return true;
      } catch (error) {
        console.error("下载书签失败:", error);
        await browser.storage.local.set({ lastSyncError: String(error), syncIncomplete: true });
        throw error;
      }
    }
    async function getBookmarks() {
      let bookmarkTree = await browser.bookmarks.getTree();
      if (bookmarkTree && bookmarkTree[0].id === "root________") {
        curBrowserType = BrowserType.FIREFOX;
      } else {
        curBrowserType = BrowserType.CHROME;
      }
      return bookmarkTree;
    }
    async function createBookmarkTree(bookmarkList) {
      if (!bookmarkList || bookmarkList.length === 0) {
        console.log("要创建的书签列表为空，跳过");
        return;
      }
      const rootFoldersMap = /* @__PURE__ */ new Map();
      if (curBrowserType == BrowserType.FIREFOX) {
        const firefoxRoots = ["menu________", "toolbar_____", "unfiled_____", "mobile______"];
        for (const rootId of firefoxRoots) {
          try {
            const folder = await browser.bookmarks.get(rootId);
            if (folder && folder.length > 0) {
              console.log(`Firefox根文件夹 ${rootId} 存在`);
              rootFoldersMap.set(rootId, rootId);
            }
          } catch (error) {
            console.log(`Firefox根文件夹 ${rootId} 不存在: ${error}`);
          }
        }
      } else {
        const chromeRoots = ["1", "2", "3"];
        for (const rootId of chromeRoots) {
          try {
            const folder = await browser.bookmarks.get(rootId);
            if (folder && folder.length > 0) {
              console.log(`Chrome根文件夹 ${rootId} 存在`);
              rootFoldersMap.set(rootId, rootId);
            }
          } catch (error) {
            console.log(`Chrome根文件夹 ${rootId} 不存在: ${error}`);
          }
        }
      }
      let defaultFolderId = "2";
      if (curBrowserType == BrowserType.FIREFOX) {
        defaultFolderId = "unfiled_____";
      }
      if (!rootFoldersMap.has(defaultFolderId)) {
        if (rootFoldersMap.size > 0) {
          defaultFolderId = rootFoldersMap.keys().next().value;
          console.log(`默认文件夹不存在，使用 ${defaultFolderId} 作为替代`);
        } else {
          console.error("没有找到任何有效的根文件夹，无法创建书签");
          return;
        }
      }
      const getValidParentId = async (proposedId) => {
        if (typeof proposedId !== "string" || !proposedId) {
          return defaultFolderId;
        }
        try {
          const result2 = await browser.bookmarks.get(proposedId);
          if (result2 && result2.length > 0) {
            return proposedId;
          }
        } catch (error) {
          console.log(`父ID ${proposedId} 无效: ${error}`);
        }
        return defaultFolderId;
      };
      for (const node of bookmarkList) {
        if (node.title === RootBookmarksType.MenuFolder || node.title === RootBookmarksType.MobileFolder || node.title === RootBookmarksType.ToolbarFolder || node.title === RootBookmarksType.UnfiledFolder) {
          let targetParentId = defaultFolderId;
          if (curBrowserType === BrowserType.FIREFOX) {
            switch (node.title) {
              case RootBookmarksType.MenuFolder:
                targetParentId = rootFoldersMap.has("menu________") ? "menu________" : defaultFolderId;
                break;
              case RootBookmarksType.MobileFolder:
                targetParentId = rootFoldersMap.has("mobile______") ? "mobile______" : defaultFolderId;
                break;
              case RootBookmarksType.ToolbarFolder:
                targetParentId = rootFoldersMap.has("toolbar_____") ? "toolbar_____" : defaultFolderId;
                break;
              case RootBookmarksType.UnfiledFolder:
                targetParentId = rootFoldersMap.has("unfiled_____") ? "unfiled_____" : defaultFolderId;
                break;
            }
          } else {
            switch (node.title) {
              case RootBookmarksType.MobileFolder:
                targetParentId = rootFoldersMap.has("3") ? "3" : defaultFolderId;
                break;
              case RootBookmarksType.ToolbarFolder:
                targetParentId = rootFoldersMap.has("1") ? "1" : defaultFolderId;
                break;
              case RootBookmarksType.UnfiledFolder:
              case RootBookmarksType.MenuFolder:
                targetParentId = rootFoldersMap.has("2") ? "2" : defaultFolderId;
                break;
            }
          }
          if (node.children && node.children.length > 0) {
            for (const child of node.children) {
              if (child) {
                child.parentId = targetParentId;
              }
            }
            await createBookmarkTree(node.children);
          }
          continue;
        }
        try {
          const validParentId = await getValidParentId(node.parentId);
          console.log(`创建书签: ${node.title}${node.url ? ", URL: " + node.url : " (文件夹)"}, 使用父ID: ${validParentId}`);
          let createdNode;
          try {
            createdNode = await browser.bookmarks.create({
              parentId: validParentId,
              title: node.title,
              url: node.url
            });
            console.log(`书签创建成功: ${node.title}, 新ID: ${createdNode.id}`);
          } catch (createError) {
            console.error(`创建书签失败: ${node.title}`, createError);
            if (node.url) {
              try {
                console.log(`尝试将 ${node.title} 作为文件夹创建`);
                createdNode = await browser.bookmarks.create({
                  parentId: validParentId,
                  title: node.title
                });
                console.log(`作为文件夹创建成功: ${node.title}, 新ID: ${createdNode.id}`);
              } catch (folderError) {
                console.error(`作为文件夹创建也失败: ${node.title}`, folderError);
                continue;
              }
            } else {
              continue;
            }
          }
          if (createdNode && createdNode.id && node.children && node.children.length > 0) {
            const createdNodeId = createdNode.id;
            for (const child of node.children) {
              child.parentId = createdNodeId;
            }
            await createBookmarkTree(node.children);
          }
        } catch (nodeError) {
          console.error(`处理书签节点失败: ${node.title}`, nodeError);
        }
      }
    }
    function getBookmarkCount(bookmarkList) {
      let count = 0;
      if (bookmarkList) {
        bookmarkList.forEach((c) => {
          if (c.url) {
            count = count + 1;
          } else {
            count = count + getBookmarkCount(c.children);
          }
        });
      }
      return count;
    }
    async function refreshLocalCount() {
      let bookmarkList = await getBookmarks();
      const count = getBookmarkCount(bookmarkList);
      await browser.storage.local.set({ localCount: count });
    }
    function updateLastSyncTime() {
      lastSyncTime = Date.now();
      browser.storage.local.set({ lastSyncTime });
      console.log("更新最后同步时间:", new Date(lastSyncTime).toLocaleString());
    }
    function formatBookmarks(bookmarks) {
      if (bookmarks[0].children) {
        for (let a2 of bookmarks[0].children) {
          switch (a2.id) {
            case "1":
            case "toolbar_____":
              a2.title = RootBookmarksType.ToolbarFolder;
              break;
            case "menu________":
              a2.title = RootBookmarksType.MenuFolder;
              break;
            case "2":
            case "unfiled_____":
              a2.title = RootBookmarksType.UnfiledFolder;
              break;
            case "3":
            case "mobile______":
              a2.title = RootBookmarksType.MobileFolder;
              break;
          }
        }
      }
      let a = format(bookmarks[0]);
      return a.children;
    }
    function format(b) {
      var _a2;
      b.dateAdded = void 0;
      b.dateGroupModified = void 0;
      b.id = void 0;
      b.index = void 0;
      b.parentId = void 0;
      b.type = void 0;
      b.unmodifiable = void 0;
      if (b.children && b.children.length > 0) {
        (_a2 = b.children) == null ? void 0 : _a2.map((c) => format(c));
      }
      return b;
    }
    function createBookmarkMap(bookmarks) {
      const urlMap = {};
      const folderMap = {};
      function traverse(items, path = "") {
        if (!items) return;
        for (const item of items) {
          const currentPath = path ? `${path}/${item.title}` : item.title;
          if (item.url) {
            urlMap[item.url] = item;
          } else {
            folderMap[currentPath] = item;
          }
          if (item.children && item.children.length > 0) {
            traverse(item.children, currentPath);
          }
        }
      }
      traverse(bookmarks);
      return { urlMap, folderMap };
    }
    async function mergeBookmarks(localBookmarks, remoteBookmarks) {
      console.log("开始智能合并本地和远程书签");
      try {
        if (!remoteBookmarks || remoteBookmarks.length === 0) {
          console.warn("远程书签为空，保留本地书签");
          return true;
        }
        const localMaps = createBookmarkMap(localBookmarks);
        const remoteMaps = createBookmarkMap(remoteBookmarks);
        const localMap = localMaps.urlMap;
        const remoteMap = remoteMaps.urlMap;
        console.log(`本地书签映射创建完成，URL条目数: ${Object.keys(localMap).length}，文件夹条目数: ${Object.keys(localMaps.folderMap).length}`);
        console.log(`远程书签映射创建完成，URL条目数: ${Object.keys(remoteMap).length}，文件夹条目数: ${Object.keys(remoteMaps.folderMap).length}`);
        const toAdd = [];
        const toUpdate = [];
        const toDelete = [];
        for (const url in remoteMap) {
          if (!localMap[url]) {
            console.log(`发现新书签需要添加: ${remoteMap[url].title}, URL: ${url}`);
            toAdd.push(remoteMap[url]);
          } else if (localMap[url].title !== remoteMap[url].title) {
            console.log(`发现书签需要更新: ${localMap[url].title} -> ${remoteMap[url].title}, URL: ${url}`);
            toUpdate.push({
              id: localMap[url].id || "",
              title: remoteMap[url].title,
              url
            });
          }
        }
        for (const url in localMap) {
          if (!remoteMap[url]) {
            console.log(`发现书签需要删除: ${localMap[url].title}, URL: ${url}`);
            toDelete.push(url);
          }
        }
        console.log(`需要添加 ${toAdd.length} 个远程书签到本地`);
        console.log(`需要更新 ${toUpdate.length} 个本地书签`);
        console.log(`需要删除 ${toDelete.length} 个本地书签`);
        if (toDelete.length > 0) {
          console.log("开始删除不在远程的本地书签...");
          const allBookmarkNodes = await browser.bookmarks.search({});
          for (const url of toDelete) {
            const matchingNodes = allBookmarkNodes.filter((node) => node.url === url);
            for (const node of matchingNodes) {
              try {
                console.log(`删除书签: ${node.title}, URL: ${url}, ID: ${node.id}`);
                await browser.bookmarks.remove(node.id);
              } catch (error) {
                console.error(`删除书签失败: ${node.title}, URL: ${url}`, error);
              }
            }
          }
        }
        if (toUpdate.length > 0) {
          console.log("开始更新本地书签...");
          for (const item of toUpdate) {
            try {
              console.log(`更新书签: ID=${item.id}, 标题从旧标题变为 "${item.title}", URL: ${item.url}`);
              await browser.bookmarks.update(item.id, {
                title: item.title
              });
            } catch (error) {
              console.error(`更新书签失败: ID=${item.id}, 新标题="${item.title}"`, error);
            }
          }
        }
        if (toAdd.length > 0) {
          console.log("开始添加远程书签到本地...");
          try {
            console.log("正在映射远程文件夹结构到本地");
            const allLocalFolders = await browser.bookmarks.search({});
            const localFolderMap = /* @__PURE__ */ new Map();
            const rootFolderIds = {};
            if (curBrowserType === BrowserType.CHROME) {
              rootFolderIds[RootBookmarksType.ToolbarFolder] = "1";
              rootFolderIds[RootBookmarksType.UnfiledFolder] = "2";
              rootFolderIds[RootBookmarksType.MobileFolder] = "3";
            } else {
              rootFolderIds[RootBookmarksType.MenuFolder] = "menu________";
              rootFolderIds[RootBookmarksType.ToolbarFolder] = "toolbar_____";
              rootFolderIds[RootBookmarksType.UnfiledFolder] = "unfiled_____";
              rootFolderIds[RootBookmarksType.MobileFolder] = "mobile______";
            }
            async function addBookmarkWithStructure(bookmark, defaultParentId) {
              try {
                let parentId = defaultParentId;
                if (!bookmark.url) {
                  console.log(`创建文件夹: ${bookmark.title}`);
                  const newFolder = await browser.bookmarks.create({
                    parentId,
                    title: bookmark.title
                  });
                  if (bookmark.children && bookmark.children.length > 0) {
                    for (const child of bookmark.children) {
                      await addBookmarkWithStructure(child, newFolder.id);
                    }
                  }
                } else {
                  console.log(`添加书签: ${bookmark.title}, URL: ${bookmark.url}`);
                  await browser.bookmarks.create({
                    parentId,
                    title: bookmark.title,
                    url: bookmark.url
                  });
                }
              } catch (error) {
                console.error(`添加书签结构失败: ${bookmark.title}`, error);
              }
            }
            for (const bookmark of toAdd) {
              let defaultParentId = "2";
              if (curBrowserType === BrowserType.FIREFOX) {
                defaultParentId = "unfiled_____";
              }
              await addBookmarkWithStructure(bookmark, defaultParentId);
            }
          } catch (error) {
            console.error("批量添加书签过程中发生错误:", error);
          }
        }
        console.log("智能合并完成");
        return true;
      } catch (error) {
        console.error("智能合并书签时发生错误:", error);
        return false;
      }
    }
  });
  background;
  function initPlugins() {
  }
  function print(method, ...args) {
    if (typeof args[0] === "string") {
      const message = args.shift();
      method(`[wxt] ${message}`, ...args);
    } else {
      method("[wxt]", ...args);
    }
  }
  const logger = {
    debug: (...args) => print(console.debug, ...args),
    log: (...args) => print(console.log, ...args),
    warn: (...args) => print(console.warn, ...args),
    error: (...args) => print(console.error, ...args)
  };
  let ws;
  function getDevServerWebSocket() {
    if (ws == null) {
      const serverUrl = `${"ws:"}//${"localhost"}:${3e3}`;
      logger.debug("Connecting to dev server @", serverUrl);
      ws = new WebSocket(serverUrl, "vite-hmr");
      ws.addWxtEventListener = ws.addEventListener.bind(ws);
      ws.sendCustom = (event, payload) => ws == null ? void 0 : ws.send(JSON.stringify({ type: "custom", event, payload }));
      ws.addEventListener("open", () => {
        logger.debug("Connected to dev server");
      });
      ws.addEventListener("close", () => {
        logger.debug("Disconnected from dev server");
      });
      ws.addEventListener("error", (event) => {
        logger.error("Failed to connect to dev server", event);
      });
      ws.addEventListener("message", (e) => {
        try {
          const message = JSON.parse(e.data);
          if (message.type === "custom") {
            ws == null ? void 0 : ws.dispatchEvent(
              new CustomEvent(message.event, { detail: message.data })
            );
          }
        } catch (err) {
          logger.error("Failed to handle message", err);
        }
      });
    }
    return ws;
  }
  function keepServiceWorkerAlive() {
    setInterval(async () => {
      await browser.runtime.getPlatformInfo();
    }, 5e3);
  }
  function reloadContentScript(payload) {
    const manifest = browser.runtime.getManifest();
    if (manifest.manifest_version == 2) {
      void reloadContentScriptMv2();
    } else {
      void reloadContentScriptMv3(payload);
    }
  }
  async function reloadContentScriptMv3({
    registration,
    contentScript
  }) {
    if (registration === "runtime") {
      await reloadRuntimeContentScriptMv3(contentScript);
    } else {
      await reloadManifestContentScriptMv3(contentScript);
    }
  }
  async function reloadManifestContentScriptMv3(contentScript) {
    const id = `wxt:${contentScript.js[0]}`;
    logger.log("Reloading content script:", contentScript);
    const registered = await browser.scripting.getRegisteredContentScripts();
    logger.debug("Existing scripts:", registered);
    const existing = registered.find((cs) => cs.id === id);
    if (existing) {
      logger.debug("Updating content script", existing);
      await browser.scripting.updateContentScripts([{ ...contentScript, id }]);
    } else {
      logger.debug("Registering new content script...");
      await browser.scripting.registerContentScripts([{ ...contentScript, id }]);
    }
    await reloadTabsForContentScript(contentScript);
  }
  async function reloadRuntimeContentScriptMv3(contentScript) {
    logger.log("Reloading content script:", contentScript);
    const registered = await browser.scripting.getRegisteredContentScripts();
    logger.debug("Existing scripts:", registered);
    const matches = registered.filter((cs) => {
      var _a2, _b2;
      const hasJs = (_a2 = contentScript.js) == null ? void 0 : _a2.find((js) => {
        var _a3;
        return (_a3 = cs.js) == null ? void 0 : _a3.includes(js);
      });
      const hasCss = (_b2 = contentScript.css) == null ? void 0 : _b2.find((css) => {
        var _a3;
        return (_a3 = cs.css) == null ? void 0 : _a3.includes(css);
      });
      return hasJs || hasCss;
    });
    if (matches.length === 0) {
      logger.log(
        "Content script is not registered yet, nothing to reload",
        contentScript
      );
      return;
    }
    await browser.scripting.updateContentScripts(matches);
    await reloadTabsForContentScript(contentScript);
  }
  async function reloadTabsForContentScript(contentScript) {
    const allTabs = await browser.tabs.query({});
    const matchPatterns = contentScript.matches.map(
      (match) => new MatchPattern(match)
    );
    const matchingTabs = allTabs.filter((tab) => {
      const url = tab.url;
      if (!url)
        return false;
      return !!matchPatterns.find((pattern) => pattern.includes(url));
    });
    await Promise.all(
      matchingTabs.map(async (tab) => {
        try {
          await browser.tabs.reload(tab.id);
        } catch (err) {
          logger.warn("Failed to reload tab:", err);
        }
      })
    );
  }
  async function reloadContentScriptMv2(_payload) {
    throw Error("TODO: reloadContentScriptMv2");
  }
  {
    try {
      const ws2 = getDevServerWebSocket();
      ws2.addWxtEventListener("wxt:reload-extension", () => {
        browser.runtime.reload();
      });
      ws2.addWxtEventListener("wxt:reload-content-script", (event) => {
        reloadContentScript(event.detail);
      });
      if (true) {
        ws2.addEventListener(
          "open",
          () => ws2.sendCustom("wxt:background-initialized")
        );
        keepServiceWorkerAlive();
      }
    } catch (err) {
      logger.error("Failed to setup web socket connection with dev server", err);
    }
    browser.commands.onCommand.addListener((command) => {
      if (command === "wxt:reload-extension") {
        browser.runtime.reload();
      }
    });
  }
  let result;
  try {
    initPlugins();
    result = definition.main();
    if (result instanceof Promise) {
      console.warn(
        "The background's main() function return a promise, but it must be synchronous"
      );
    }
  } catch (err) {
    logger.error("The background crashed on startup!");
    throw err;
  }
  const result$1 = result;
  return result$1;
}();
background;
